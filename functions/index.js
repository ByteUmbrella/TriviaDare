const {onValueCreated, onValueUpdated} = require('firebase-functions/v2/database');
const {onRequest} = require('firebase-functions/v2/https');
const logger = require('firebase-functions/logger');
const admin = require('firebase-admin');

// Initialize Firebase Admin
admin.initializeApp();

// Friend Request Notification - triggers when a new friend request is created
exports.onFriendRequestCreated = onValueCreated('/friendRequests/{requestId}', async (event) => {
    const requestId = event.params.requestId;
    const requestData = event.data.val();

    try {
        logger.info('Friend request created:', { requestId, from: requestData.from, to: requestData.to });

        // Get recipient's device token (person receiving the request)
        const recipientRef = admin.database().ref(`users/${requestData.to}/deviceToken`);
        const tokenSnapshot = await recipientRef.once('value');
        
        if (!tokenSnapshot.exists()) {
            logger.warn('No device token for recipient:', requestData.to);
            return null;
        }

        const tokenData = tokenSnapshot.val();
        const deviceToken = tokenData.token;

        if (!deviceToken) {
            logger.warn('Empty device token for recipient:', requestData.to);
            return null;
        }

        // Send push notification to RECIPIENT (person receiving the request)
        const message = {
            token: deviceToken,
            notification: {
                title: '👥 New Friend Request',
                body: `${requestData.fromUsername} wants to be your friend`
            },
            data: {
                type: 'friend_request',
                requestId: requestId,
                fromUserId: requestData.from,
                fromUsername: requestData.fromUsername
            },
            android: {
                notification: {
                    channelId: 'social',
                    sound: 'default'
                }
            },
            apns: {
                payload: {
                    aps: {
                        sound: 'default'
                    }
                }
            }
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

        // Get recipient's device token (person being challenged)
        const recipientRef = admin.database().ref(`users/${challengeData.to}/deviceToken`);
        const tokenSnapshot = await recipientRef.once('value');
        
        if (!tokenSnapshot.exists()) {
            logger.warn('No device token for challenged user:', challengeData.to);
            return null;
        }

        const tokenData = tokenSnapshot.val();
        const deviceToken = tokenData.token;

        if (!deviceToken) {
            logger.warn('Empty device token for challenged user:', challengeData.to);
            return null;
        }

        // Send push notification to RECIPIENT (person being challenged)
        const message = {
            token: deviceToken,
            notification: {
                title: '🎯 Challenge Request!',
                body: `${challengeData.fromUsername} challenged you to "${challengeData.packName}"`
            },
            data: {
                type: 'challenge_received',
                challengeId: challengeId,
                fromUserId: challengeData.from,
                fromUsername: challengeData.fromUsername,
                packId: challengeData.packName,
                packName: challengeData.packName
            },
            android: {
                notification: {
                    channelId: 'challenges',
                    sound: 'default'
                }
            },
            apns: {
                payload: {
                    aps: {
                        sound: 'default'
                    }
                }
            }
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

    // Only notify on status change to accepted or declined
    if (oldStatus === newStatus || (newStatus !== 'accepted' && newStatus !== 'declined')) {
        return null;
    }

    try {
        logger.info('Challenge status changed:', { challengeId, oldStatus, newStatus });

        // Get full challenge data
        const challengeRef = admin.database().ref(`challenges/${challengeId}`);
        const challengeSnapshot = await challengeRef.once('value');
        
        if (!challengeSnapshot.exists()) {
            logger.warn('Challenge not found:', challengeId);
            return null;
        }

        const challengeData = challengeSnapshot.val();

        // Get challenger's device token (person who sent the challenge)
        const challengerRef = admin.database().ref(`users/${challengeData.from}/deviceToken`);
        const tokenSnapshot = await challengerRef.once('value');
        
        if (!tokenSnapshot.exists()) {
            logger.warn('No device token for challenger:', challengeData.from);
            return null;
        }

        const tokenData = tokenSnapshot.val();
        const deviceToken = tokenData.token;

        if (!deviceToken) {
            logger.warn('Empty device token for challenger:', challengeData.from);
            return null;
        }

        // Send notification to challenger about response
        const message = {
            token: deviceToken,
            notification: {
                title: newStatus === 'accepted' ? '🎮 Challenge Accepted!' : '❌ Challenge Declined',
                body: newStatus === 'accepted' 
                    ? `${challengeData.toUsername} accepted your challenge!`
                    : `${challengeData.toUsername} declined your challenge.`
            },
            data: {
                type: 'challenge_response',
                challengeId: challengeId,
                status: newStatus,
                fromUserId: challengeData.to,
                fromUsername: challengeData.toUsername
            },
            android: {
                notification: {
                    channelId: 'challenges',
                    sound: 'default'
                }
            },
            apns: {
                payload: {
                    aps: {
                        sound: 'default'
                    }
                }
            }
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
    logger.info("Hello logs!");
    response.send("Hello from Firebase! Notifications are working!");
});