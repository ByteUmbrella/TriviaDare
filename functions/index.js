const { onValueCreated, onValueUpdated } = require('firebase-functions/v2/database');
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const logger = require('firebase-functions/logger');
const admin = require('firebase-admin');

// Initialize Firebase Admin
admin.initializeApp();

// Secret for RevenueCat REST API verification (injected securely by Firebase)
const RC_SECRET_KEY = defineSecret('REVENUECAT_SECRET_API_KEY');

const FREE_BASIC_PACKS = new Set([
  'entertainment',
  'science',
  'history',
  'sports',
  'art',
  'geography',
  'music',
  'technology',
]);

// ============================================================================
// v1.1 ENTITLEMENT VERIFICATION & ROOM AUTHORIZATION
// ============================================================================

// Verifies a generic $3.99 consumable purchase against RevenueCat's REST API
// and atomically grants the selected packId into users/{uid}/unlockedPacks.
exports.verifyAndGrantPackPurchase = onRequest(
  { secrets: [RC_SECRET_KEY], cors: true },
  async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      if (!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }

      const decoded = await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1]);
      const uid = decoded.uid;

      const { packId, productId, store, transactionId } = req.body || {};
      if (!packId || !productId || !transactionId) {
        return res.status(400).json({ success: false, error: 'Missing required fields' });
      }

      // Prevent duplicate redemption of the same transactionId
      const txRef = admin.database().ref(`users/${uid}/purchases/${transactionId}`);
      const existingTx = await txRef.once('value');
      if (existingTx.exists()) {
        return res.status(200).json({ success: true, alreadyProcessed: true });
      }

      // Verify transaction against RevenueCat REST API
      const rcRes = await fetch(
        `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(uid)}`,
        {
          headers: { Authorization: `Bearer ${RC_SECRET_KEY.value()}` },
        }
      );

      if (!rcRes.ok) {
        logger.error('RevenueCat API error:', { status: rcRes.status, uid });
        return res.status(502).json({ success: false, error: 'RevenueCat verification unavailable' });
      }

      const rcData = await rcRes.json();
      const nonSubs = rcData?.subscriber?.non_subscriptions?.[productId] || [];
      const matched = nonSubs.find(
        (t) => t.id === transactionId || t.store_transaction_id === transactionId
      );

      if (!matched) {
        logger.warn('Transaction not found in RevenueCat:', { uid, productId, transactionId });
        return res.status(403).json({ success: false, error: 'Transaction not found in RevenueCat' });
      }

      // Grant pack atomically
      const updates = {
        [`users/${uid}/unlockedPacks/${packId}`]: true,
        [`users/${uid}/purchases/${transactionId}`]: {
          packId,
          productId,
          store: store || matched.store || 'unknown',
          purchasedAt: new Date().toISOString(),
          verifiedVia: 'revenuecat_rest_api',
        },
      };

      await admin.database().ref().update(updates);
      logger.info('Granted pack unlock:', { uid, packId, productId, transactionId });

      return res.status(200).json({ success: true, packId });
    } catch (err) {
      logger.error('verifyAndGrantPackPurchase error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

// Verifies the room host owns the selected pack and stamps authorizedPackId / authorizedPackVersion
exports.authorizeRoomPack = onRequest({ cors: true }, async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'Unauthorized' });
    }

    const decoded = await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1]);
    const uid = decoded.uid;

    const { roomCode, packId, packVersion = 1 } = req.body || {};
    if (!roomCode || !packId) {
      return res.status(400).json({ success: false, error: 'Missing roomCode or packId' });
    }

    const roomRef = admin.database().ref(`rooms/${roomCode}`);
    const roomSnap = await roomRef.once('value');
    if (!roomSnap.exists()) {
      return res.status(404).json({ success: false, error: 'Room not found' });
    }

    const room = roomSnap.val();
    if (room.hostAuthUid && room.hostAuthUid !== uid) {
      return res.status(403).json({ success: false, error: 'Only the room host can authorize packs' });
    }

    let isAuthorized = FREE_BASIC_PACKS.has(packId);

    if (!isAuthorized) {
      const [packSnap, fullAccessSnap] = await Promise.all([
        admin.database().ref(`users/${uid}/unlockedPacks/${packId}`).once('value'),
        admin.database().ref(`users/${uid}/hasFullAccess`).once('value'),
      ]);
      isAuthorized = packSnap.val() === true || fullAccessSnap.val() === true;
    }

    if (!isAuthorized) {
      return res.status(403).json({ success: false, error: 'Host does not own this pack' });
    }

    await roomRef.update({
      authorizedPackId: packId,
      authorizedPackVersion: packVersion,
      authorizedAt: new Date().toISOString(),
    });

    logger.info('Authorized room pack:', { roomCode, uid, packId, packVersion });
    return res.status(200).json({
      success: true,
      authorizedPackId: packId,
      authorizedPackVersion: packVersion,
    });
  } catch (err) {
    logger.error('authorizeRoomPack error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================================
// EXISTING PUSH NOTIFICATION TRIGGERS
// ============================================================================

// Friend Request Notification - triggers when a new friend request is created
exports.onFriendRequestCreated = onValueCreated('/friendRequests/{requestId}', async (event) => {
  const requestId = event.params.requestId;
  const requestData = event.data.val();

  try {
    logger.info('Friend request created:', { requestId, from: requestData.from, to: requestData.to });

    const recipientRef = admin.database().ref(`users/${requestData.to}/deviceToken`);
    const tokenSnapshot = await recipientRef.once('value');

    if (!tokenSnapshot.exists()) {
      logger.warn('No device token for recipient:', requestData.to);
      return null;
    }

    const deviceToken = tokenSnapshot.val().token;
    if (!deviceToken) {
      logger.warn('Empty device token for recipient:', requestData.to);
      return null;
    }

    const message = {
      token: deviceToken,
      notification: {
        title: '👥 New Friend Request',
        body: `${requestData.fromUsername} wants to be your friend`,
      },
      data: {
        type: 'friend_request',
        requestId: requestId,
        fromUserId: requestData.from,
        fromUsername: requestData.fromUsername,
      },
      android: {
        notification: {
          channelId: 'social',
          sound: 'default',
        },
      },
      apns: {
        payload: {
          aps: {
            sound: 'default',
          },
        },
      },
    };

    const response = await admin.messaging().send(message);
    logger.info('Successfully sent friend request notification:', { response, recipient: requestData.to });
    return response;
  } catch (error) {
    logger.error('Error sending friend request notification:', error);
    return null;
  }
});

// Challenge Notification - triggers when a new challenge is created
exports.onChallengeCreated = onValueCreated('/challenges/{challengeId}', async (event) => {
  const challengeId = event.params.challengeId;
  const challengeData = event.data.val();

  try {
    logger.info('Challenge created:', { challengeId, from: challengeData.from, to: challengeData.to });

    const recipientRef = admin.database().ref(`users/${challengeData.to}/deviceToken`);
    const tokenSnapshot = await recipientRef.once('value');

    if (!tokenSnapshot.exists()) {
      logger.warn('No device token for challenged user:', challengeData.to);
      return null;
    }

    const deviceToken = tokenSnapshot.val().token;
    if (!deviceToken) {
      logger.warn('Empty device token for challenged user:', challengeData.to);
      return null;
    }

    const message = {
      token: deviceToken,
      notification: {
        title: '🎯 Challenge Request!',
        body: `${challengeData.fromUsername} challenged you to "${challengeData.packName}"`,
      },
      data: {
        type: 'challenge_received',
        challengeId: challengeId,
        fromUserId: challengeData.from,
        fromUsername: challengeData.fromUsername,
        packId: challengeData.packName,
        packName: challengeData.packName,
      },
      android: {
        notification: {
          channelId: 'challenges',
          sound: 'default',
        },
      },
      apns: {
        payload: {
          aps: {
            sound: 'default',
          },
        },
      },
    };

    const response = await admin.messaging().send(message);
    logger.info('Successfully sent challenge notification:', { response, recipient: challengeData.to });
    return response;
  } catch (error) {
    logger.error('Error sending challenge notification:', error);
    return null;
  }
});

// Challenge Response Notification - triggers when challenge status changes
exports.onChallengeStatusChanged = onValueUpdated('/challenges/{challengeId}/status', async (event) => {
  const challengeId = event.params.challengeId;
  const oldStatus = event.data.before.val();
  const newStatus = event.data.after.val();

  if (oldStatus === newStatus || (newStatus !== 'accepted' && newStatus !== 'declined')) {
    return null;
  }

  try {
    logger.info('Challenge status changed:', { challengeId, oldStatus, newStatus });

    const challengeRef = admin.database().ref(`challenges/${challengeId}`);
    const challengeSnapshot = await challengeRef.once('value');

    if (!challengeSnapshot.exists()) {
      logger.warn('Challenge not found:', challengeId);
      return null;
    }

    const challengeData = challengeSnapshot.val();
    const challengerRef = admin.database().ref(`users/${challengeData.from}/deviceToken`);
    const tokenSnapshot = await challengerRef.once('value');

    if (!tokenSnapshot.exists()) {
      logger.warn('No device token for challenger:', challengeData.from);
      return null;
    }

    const deviceToken = tokenSnapshot.val().token;
    if (!deviceToken) {
      logger.warn('Empty device token for challenger:', challengeData.from);
      return null;
    }

    const message = {
      token: deviceToken,
      notification: {
        title: newStatus === 'accepted' ? '🎮 Challenge Accepted!' : '❌ Challenge Declined',
        body:
          newStatus === 'accepted'
            ? `${challengeData.toUsername} accepted your challenge!`
            : `${challengeData.toUsername} declined your challenge.`,
      },
      data: {
        type: 'challenge_response',
        challengeId: challengeId,
        status: newStatus,
        fromUserId: challengeData.to,
        fromUsername: challengeData.toUsername,
      },
      android: {
        notification: {
          channelId: 'challenges',
          sound: 'default',
        },
      },
      apns: {
        payload: {
          aps: {
            sound: 'default',
          },
        },
      },
    };

    const response = await admin.messaging().send(message);
    logger.info('Successfully sent challenge response notification:', { response, recipient: challengeData.from });
    return response;
  } catch (error) {
    logger.error('Error sending challenge response notification:', error);
    return null;
  }
});

// Test function
exports.helloWorld = onRequest((request, response) => {
  logger.info('Hello logs!');
  response.send('Hello from Firebase! Notifications are working!');
});