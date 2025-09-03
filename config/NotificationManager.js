import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export class NotificationManager {
  constructor() {
    this.notificationTypes = {
      FRIEND_REQUEST: 'friend_request',
      CHALLENGE_RECEIVED: 'challenge_received',
      CHALLENGE_REMINDER: 'challenge_reminder',
    };
    this.setupNotifications();
  }

  async setupNotifications() {
    try {
      await this.registerForPushNotificationsAsync();
      
      this.notificationListener = Notifications.addNotificationReceivedListener(notification => {
        console.log('Notification received:', notification);
      });

      this.responseListener = Notifications.addNotificationResponseReceivedListener(response => {
        this.handleNotificationResponse(response);
      });
    } catch (error) {
      console.error('Error setting up notifications:', error);
    }
  }

  async registerForPushNotificationsAsync() {
    let token;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('social', {
        name: 'Social Notifications',
        description: 'Friend requests and social interactions',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
      });

      await Notifications.setNotificationChannelAsync('challenges', {
        name: 'Challenge Notifications',
        description: 'Friend challenges and game invitations',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
      });
    }

    if (Device.isDevice) {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      
      if (finalStatus !== 'granted') {
        console.log('Failed to get push token for push notification!');
        return;
      }
      
      try {
        const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
        if (!projectId) {
          throw new Error('Project ID not found');
        }
        token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
        console.log('Push token:', token);
        await this.saveDeviceToken(token);
      } catch (e) {
        console.error('Error getting push token:', e);
      }
    } else {
      console.log('Must use physical device for Push Notifications');
    }

    return token;
  }

  async saveDeviceToken(token) {
    try {
      await AsyncStorage.setItem('deviceToken', token);
      await this.sendTokenToServer(token);
    } catch (error) {
      console.error('Error saving device token:', error);
    }
  }

  async sendTokenToServer(token) {
    try {
      const userId = await this.getUserId();
      if (!userId) {
        console.log('No user ID found, skipping token registration');
        return;
      }

      // Replace with your actual API endpoint
      const response = await fetch('https://your-api.com/register-device', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await this.getAuthToken()}`,
        },
        body: JSON.stringify({
          deviceToken: token,
          platform: Platform.OS,
          userId: userId,
        }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to register device token');
      }
    } catch (error) {
      console.error('Error sending token to server:', error);
    }
  }

  async sendFriendRequestNotification(requestData) {
    try {
      // Check if user has enabled friend request notifications
      const settings = await this.getNotificationSettings();
      if (!settings.friendRequests) {
        console.log('Friend request notifications disabled by user');
        return;
      }

      // Check if it's quiet time
      if (await this.isQuietTime()) {
        console.log('Quiet time - scheduling notification for later');
        const quietEndTime = await this.getQuietEndTime();
        await this.scheduleNotificationForTime(requestData, this.notificationTypes.FRIEND_REQUEST, quietEndTime);
        return;
      }

      await Notifications.scheduleNotificationAsync({
        content: {
          title: '👥 New Friend Request',
          body: `${requestData.fromUsername} wants to be your friend`,
          data: {
            type: this.notificationTypes.FRIEND_REQUEST,
            requestId: requestData.requestId,
            fromUserId: requestData.fromUserId,
            fromUsername: requestData.fromUsername,
          },
          categoryIdentifier: 'friend_request',
          sound: settings.sound ? 'default' : null,
        },
        trigger: null,
      });
    } catch (error) {
      console.error('Error sending friend request notification:', error);
    }
  }

  async sendChallengeNotification(challengeData) {
    try {
      // Check if user has enabled challenge notifications
      const settings = await this.getNotificationSettings();
      if (!settings.challenges) {
        console.log('Challenge notifications disabled by user');
        return;
      }

      // Check if it's quiet time
      if (await this.isQuietTime()) {
        console.log('Quiet time - scheduling notification for later');
        const quietEndTime = await this.getQuietEndTime();
        await this.scheduleNotificationForTime(challengeData, this.notificationTypes.CHALLENGE_RECEIVED, quietEndTime);
        return;
      }

      await Notifications.scheduleNotificationAsync({
        content: {
          title: '🎯 Challenge Request!',
          body: `${challengeData.fromUsername} challenged you to "${challengeData.packName}"`,
          data: {
            type: this.notificationTypes.CHALLENGE_RECEIVED,
            challengeId: challengeData.challengeId,
            fromUserId: challengeData.fromUserId,
            fromUsername: challengeData.fromUsername,
            packId: challengeData.packId,
            packName: challengeData.packName,
          },
          categoryIdentifier: 'challenge',
          sound: settings.sound ? 'default' : null,
        },
        trigger: null,
      });
    } catch (error) {
      console.error('Error sending challenge notification:', error);
    }
  }

  async scheduleChallengeReminder(challengeData, hoursDelay = 24) {
    try {
      // Check if user has enabled challenge reminders
      const settings = await this.getNotificationSettings();
      if (!settings.challengeReminders) {
        console.log('Challenge reminders disabled by user');
        return;
      }

      await Notifications.scheduleNotificationAsync({
        content: {
          title: '⏰ Pending Challenge',
          body: `Don't forget! ${challengeData.fromUsername} is waiting for you to accept their challenge`,
          data: {
            type: this.notificationTypes.CHALLENGE_REMINDER,
            challengeId: challengeData.challengeId,
            fromUserId: challengeData.fromUserId,
            fromUsername: challengeData.fromUsername,
          },
          sound: settings.sound ? 'default' : null,
        },
        trigger: {
          seconds: hoursDelay * 60 * 60,
        },
      });
    } catch (error) {
      console.error('Error scheduling challenge reminder:', error);
    }
  }

  handleNotificationResponse(response) {
    const { type, ...data } = response.notification.request.content.data;

    switch (type) {
      case this.notificationTypes.FRIEND_REQUEST:
        this.navigateToFriendRequests(data.requestId);
        break;
      case this.notificationTypes.CHALLENGE_RECEIVED:
      case this.notificationTypes.CHALLENGE_REMINDER:
        this.navigateToChallenge(data.challengeId);
        break;
      default:
        this.navigateToHome();
    }
  }

  async acceptFriendRequest(requestId, fromUserId) {
    try {
      const response = await fetch(`https://your-api.com/friend-requests/${requestId}/accept`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await this.getAuthToken()}`,
        },
        body: JSON.stringify({ fromUserId }),
      });

      if (response.ok) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: '✅ Friend Added',
            body: 'You are now friends!',
          },
          trigger: null,
        });
      }
    } catch (error) {
      console.error('Error accepting friend request:', error);
    }
  }

  async declineFriendRequest(requestId) {
    try {
      await fetch(`https://your-api.com/friend-requests/${requestId}/decline`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${await this.getAuthToken()}`,
        },
      });
    } catch (error) {
      console.error('Error declining friend request:', error);
    }
  }

  async acceptChallenge(challengeId) {
    try {
      const response = await fetch(`https://your-api.com/challenges/${challengeId}/accept`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${await this.getAuthToken()}`,
        },
      });

      if (response.ok) {
        this.navigateToChallenge(challengeId);
      }
    } catch (error) {
      console.error('Error accepting challenge:', error);
    }
  }

  async declineChallenge(challengeId) {
    try {
      await fetch(`https://your-api.com/challenges/${challengeId}/decline`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${await this.getAuthToken()}`,
        },
      });
    } catch (error) {
      console.error('Error declining challenge:', error);
    }
  }

  navigateToFriendRequests(requestId = null) {
    console.log('Navigate to friend requests:', requestId);
  }

  navigateToChallenge(challengeId) {
    console.log('Navigate to challenge:', challengeId);
  }

  navigateToHome() {
    console.log('Navigate to home');
  }

  async getNotificationSettings() {
    try {
      const settings = await AsyncStorage.getItem('notificationSettings');
      return settings ? JSON.parse(settings) : this.getDefaultSettings();
    } catch (error) {
      console.error('Error getting notification settings:', error);
      return this.getDefaultSettings();
    }
  }

  async updateNotificationSettings(settings) {
    try {
      await AsyncStorage.setItem('notificationSettings', JSON.stringify(settings));
      
      const userId = await this.getUserId();
      if (userId) {
        await fetch('https://your-api.com/notification-settings', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${await this.getAuthToken()}`,
          },
          body: JSON.stringify({
            userId,
            settings,
          }),
        });
      }
    } catch (error) {
      console.error('Error updating notification settings:', error);
    }
  }

  getDefaultSettings() {
    return {
      friendRequests: true,
      challenges: true,
      challengeReminders: true,
      sound: true,
      vibration: true,
      quietHoursEnabled: false,
      quietHoursStart: '22:00',
      quietHoursEnd: '08:00',
      respectSystemDND: true,
    };
  }

  // ============= QUIET TIME & DEVICE PREFERENCE HELPERS =============

  async isQuietTime() {
    const settings = await this.getNotificationSettings();
    
    // Always respect system DND if enabled
    if (settings.respectSystemDND) {
      // Note: Expo automatically handles system DND, so this is more for logging
      console.log('Respecting system Do Not Disturb settings');
    }

    // Check app-specific quiet hours
    if (!settings.quietHoursEnabled) return false;

    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();
    
    const startTime = this.parseTimeString(settings.quietHoursStart);
    const endTime = this.parseTimeString(settings.quietHoursEnd);

    if (startTime <= endTime) {
      return currentTime >= startTime && currentTime <= endTime;
    } else {
      // Quiet hours span midnight
      return currentTime >= startTime || currentTime <= endTime;
    }
  }

  async getQuietEndTime() {
    const settings = await this.getNotificationSettings();
    const today = new Date();
    const [hours, minutes] = settings.quietHoursEnd.split(':').map(Number);
    
    const endTime = new Date(today);
    endTime.setHours(hours, minutes, 0, 0);
    
    // If end time is earlier in the day, it's tomorrow
    if (endTime <= today) {
      endTime.setDate(endTime.getDate() + 1);
    }
    
    return endTime;
  }

  parseTimeString(timeStr) {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return hours * 60 + minutes;
  }

  async scheduleNotificationForTime(data, type, scheduledTime) {
    try {
      const content = type === this.notificationTypes.FRIEND_REQUEST 
        ? {
            title: '👥 New Friend Request',
            body: `${data.fromUsername} wants to be your friend`,
            data: {
              type: this.notificationTypes.FRIEND_REQUEST,
              requestId: data.requestId,
              fromUserId: data.fromUserId,
              fromUsername: data.fromUsername,
            },
          }
        : {
            title: '🎯 Challenge Request!',
            body: `${data.fromUsername} challenged you to "${data.packName}"`,
            data: {
              type: this.notificationTypes.CHALLENGE_RECEIVED,
              challengeId: data.challengeId,
              fromUserId: data.fromUserId,
              fromUsername: data.fromUsername,
              packId: data.packId,
              packName: data.packName,
            },
          };

      await Notifications.scheduleNotificationAsync({
        content,
        trigger: { date: scheduledTime },
      });
    } catch (error) {
      console.error('Error scheduling notification for later:', error);
    }
  }

  // Check system notification settings
  async getSystemNotificationSettings() {
    try {
      const permissions = await Notifications.getPermissionsAsync();
      return {
        alertsAllowed: permissions.status === 'granted',
        soundsAllowed: permissions.canAskAgain !== false,
        badgesAllowed: permissions.canSetBadge,
        scheduledAllowed: permissions.canScheduleNotifications,
      };
    } catch (error) {
      console.error('Error getting system notification settings:', error);
      return { alertsAllowed: false, soundsAllowed: false, badgesAllowed: false };
    }
  }

  async clearAllNotifications() {
    await Notifications.cancelAllScheduledNotificationsAsync();
  }

  async clearChallengeNotifications(challengeId) {
    const scheduledNotifications = await Notifications.getAllScheduledNotificationsAsync();
    
    const challengeNotifications = scheduledNotifications.filter(
      notification => notification.content.data.challengeId === challengeId
    );

    for (const notification of challengeNotifications) {
      await Notifications.cancelScheduledNotificationAsync(notification.identifier);
    }
  }

  async getUserId() {
    try {
      return await AsyncStorage.getItem('userId');
    } catch (error) {
      console.error('Error getting user ID:', error);
      return null;
    }
  }

  async getAuthToken() {
    try {
      return await AsyncStorage.getItem('authToken');
    } catch (error) {
      console.error('Error getting auth token:', error);
      return null;
    }
  }

  async checkPermissions() {
    const { status } = await Notifications.getPermissionsAsync();
    return { alert: status === 'granted' };
  }

  async requestPermissions() {
    const { status } = await Notifications.requestPermissionsAsync();
    return { alert: status === 'granted' };
  }

  cleanup() {
    if (this.notificationListener) {
      Notifications.removeNotificationSubscription(this.notificationListener);
    }
    if (this.responseListener) {
      Notifications.removeNotificationSubscription(this.responseListener);
    }
  }
}

export const notificationManager = new NotificationManager();