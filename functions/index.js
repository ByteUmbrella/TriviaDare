const { onValueCreated, onValueUpdated } = require('firebase-functions/v2/database');
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const logger = require('firebase-functions/logger');
const admin = require('firebase-admin');

// Initialize Firebase Admin
admin.initializeApp();

// Secret for RevenueCat REST API verification (injected securely by Firebase)
const RC_SECRET_KEY = defineSecret('REVENUECAT_SECRET_API_KEY');

const ADMIN_UID = 'm5DBiHF0WbRkv6cIea87Zu2SMNC2';

const ALLOWED_ORIGINS = new Set([
  'https://triviadare-92612.firebaseapp.com',
  'https://triviadare-92612.web.app',
  'http://localhost:8080',
]);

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

function setCorsHeaders(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
  }
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function normalizePromoCode(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase();
}

function isValidPromoCodeFormat(code) {
  return /^[A-Z0-9_-]{3,20}$/.test(code);
}

async function verifyBearerToken(req, { requireNonAnonymous = false } = {}) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return { error: 'Unauthorized', status: 401 };
  }

  const decoded = await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1]);
  if (!decoded?.uid) {
    return { error: 'Unauthorized', status: 401 };
  }

  if (requireNonAnonymous && decoded?.firebase?.sign_in_provider === 'anonymous') {
    return { error: 'Sign in with a non-anonymous account to redeem promo codes.', status: 403 };
  }

  return { decoded };
}

// ============================================================================
// v1.1 ENTITLEMENT VERIFICATION, PROMO CODES & ROOM AUTHORIZATION
// ============================================================================

// Verifies a generic $3.99 consumable purchase against RevenueCat's REST API
// and atomically grants the selected packId into users/{uid}/unlockedPacks.
exports.verifyAndGrantPackPurchase = onRequest(
  { secrets: [RC_SECRET_KEY], cors: true },
  async (req, res) => {
    try {
      const authResult = await verifyBearerToken(req, { requireNonAnonymous: true });
      if (authResult.error) {
        return res.status(authResult.status).json({ success: false, error: authResult.error });
      }
      const uid = authResult.decoded.uid;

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

// Atomically validates & redeems a promo code server-side, enforcing usage caps
// and writing users/{uid}/unlockedPacks + users/{uid}/promoRedemptions.
exports.redeemPromoCode = onRequest(
  { region: 'us-central1', cors: false },
  async (req, res) => {
    setCorsHeaders(req, res);
    if (req.method === 'OPTIONS') return res.status(204).send('');
    if (req.method !== 'POST') {
      return res.status(405).json({ success: false, error: 'Method not allowed' });
    }

    try {
      const authResult = await verifyBearerToken(req, { requireNonAnonymous: true });
      if (authResult.error) {
        return res.status(authResult.status).json({ success: false, error: authResult.error });
      }
      const uid = authResult.decoded.uid;

      const code = normalizePromoCode(req.body?.code);
      if (!isValidPromoCodeFormat(code)) {
        return res.status(400).json({ success: false, error: 'Invalid promo code format' });
      }

      const db = admin.database();
      const redemptionRef = db.ref(`users/${uid}/promoRedemptions/${code}`);
      const existingRedemption = await redemptionRef.once('value');
      if (existingRedemption.exists()) {
        return res.status(409).json({
          success: false,
          error: 'You have already redeemed this promo code.',
        });
      }

      const codeRef = db.ref(`promoCodes/${code}`);
      let promoMeta = null;

      const txResult = await codeRef.transaction((current) => {
        if (!current || typeof current !== 'object') return current;
        if (current.active === false) return;
        if (current.expiresAt && Date.now() > Number(current.expiresAt)) return;

        const codeType = current.codeType === 'always' ? 'always' : 'standard';
        const usedCount = Number(current.usedCount || 0);
        const maxUses = Number(current.maxUses || 0);

        if (codeType === 'standard' && maxUses > 0 && usedCount >= maxUses) {
          return;
        }

        promoMeta = {
          packId: current.packId,
          productId: current.productId || current.packId,
          packName: current.packName || current.packId,
          packType: current.packType || 'trivia',
          codeType,
        };

        return {
          ...current,
          usedCount: usedCount + 1,
          lastRedeemedAt: new Date().toISOString(),
        };
      });

      if (!txResult.committed || !txResult.snapshot.exists() || !promoMeta?.packId) {
        const snap = await codeRef.once('value');
        if (!snap.exists()) {
          return res.status(404).json({ success: false, error: 'Invalid promo code' });
        }
        const val = snap.val() || {};
        if (val.active === false) {
          return res.status(400).json({ success: false, error: 'This promo code is inactive.' });
        }
        if (val.expiresAt && Date.now() > Number(val.expiresAt)) {
          return res.status(400).json({ success: false, error: 'This promo code has expired.' });
        }
        return res.status(409).json({ success: false, error: 'Promo code usage limit reached' });
      }

      const nowIso = new Date().toISOString();
      const updates = {
        [`users/${uid}/unlockedPacks/${promoMeta.packId}`]: true,
        [`users/${uid}/promoRedemptions/${code}`]: {
          code,
          packId: promoMeta.packId,
          productId: promoMeta.productId,
          packName: promoMeta.packName,
          packType: promoMeta.packType,
          codeType: promoMeta.codeType,
          redeemedAt: nowIso,
        },
      };

      if (promoMeta.packType === 'bundle') {
        updates[`users/${uid}/unlockedPacks/everythingbundle1`] = true;
        updates[`users/${uid}/unlockedPacks/EverythingBundle1`] = true;
      }

      await db.ref().update(updates);
      logger.info('Redeemed promo code:', { uid, code, packId: promoMeta.packId });

      return res.status(200).json({
        success: true,
        code,
        packId: promoMeta.packId,
        productId: promoMeta.productId,
        packName: promoMeta.packName,
        packType: promoMeta.packType,
        codeType: promoMeta.codeType,
      });
    } catch (err) {
      logger.error('redeemPromoCode error:', err);
      return res.status(500).json({ success: false, error: 'Failed to redeem promo code' });
    }
  }
);

// Admin-only helper to seed/update promoCodes in RTDB
exports.seedPromoCodes = onRequest(
  { region: 'us-central1', cors: false },
  async (req, res) => {
    setCorsHeaders(req, res);
    if (req.method === 'OPTIONS') return res.status(204).send('');
    if (req.method !== 'POST') {
      return res.status(405).json({ success: false, error: 'Method not allowed' });
    }

    try {
      const authResult = await verifyBearerToken(req, { requireNonAnonymous: true });
      if (authResult.error) {
        return res.status(authResult.status).json({ success: false, error: authResult.error });
      }
      if (authResult.decoded.uid !== ADMIN_UID) {
        return res.status(403).json({ success: false, error: 'Admin access required' });
      }

      const codes = req.body?.codes;
      if (!codes || typeof codes !== 'object') {
        return res.status(400).json({ success: false, error: 'Expected { codes: { ... } }' });
      }

      const updates = {};
      for (const [rawCode, cfg] of Object.entries(codes)) {
        const code = normalizePromoCode(rawCode);
        if (!isValidPromoCodeFormat(code) || !cfg?.packId) continue;
        updates[`promoCodes/${code}`] = {
          packId: String(cfg.packId),
          productId: String(cfg.productId || cfg.packId),
          packName: String(cfg.packName || cfg.packId),
          packType: String(cfg.packType || 'trivia'),
          codeType: cfg.codeType === 'always' ? 'always' : 'standard',
          maxUses: Number(cfg.maxUses || 0),
          usedCount: Number(cfg.usedCount || 0),
          active: cfg.active !== false,
          expiresAt: cfg.expiresAt || null,
        };
      }

      await admin.database().ref().update(updates);
      return res.status(200).json({ success: true, seededCount: Object.keys(updates).length });
    } catch (err) {
      logger.error('seedPromoCodes error:', err);
      return res.status(500).json({ success: false, error: 'Failed to seed promo codes' });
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
        title: 'New Friend Request',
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
        title: 'Challenge Request!',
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
        title: newStatus === 'accepted' ? 'Challenge Accepted!' : 'Challenge Declined',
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

exports.helloWorld = onRequest((request, response) => {
  logger.info('Hello logs!');
  response.send('Hello from Firebase! Notifications are working!');
});
