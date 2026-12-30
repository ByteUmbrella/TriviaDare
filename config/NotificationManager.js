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
      LOBBY_READY_REMINDER: 'lobby_ready_reminder',
    };
    this.setupNotifications();
  }

  async setupNotifications() {
    try {
      await this.registerForPushNotificationsAsync();

      this.notificationListener = Notifications.addNotificationReceivedListener((notification) => {
        console.log('Notification received:', notification);
      });

      this.responseListener = Notifications.addNotificationResponseReceivedListener((response) => {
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

      await Notifications.setNotificationChannelAsync('lobby', {
        name: 'Lobby Reminders',
        description: 'Host nudges to ready up in multiplayer lobbies',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 150, 200],
        lightColor: '#FFD700',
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
        return;
      }

      try {
        const projectId =
          Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
        if (!projectId) {
          throw new Error('Project ID not found');
        }
        token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
        await this.saveDeviceToken(token);
      } catch (e) {
        console.error('Error getting push token:', e);
      }
    }

    return token;
  }

  async saveDeviceToken(token) {
    try {
      await AsyncStorage.setItem('deviceToken', token);
    } catch (error) {
      console.error('Error saving device token:', error);
    }
  }

  async sendReadyReminderNotification({ hostName = 'The host', roomCode = '' } = {}) {
    try {
      const settings = await this.getNotificationSettings();
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted') return false;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: '📣 Ready Up! The Show Is Starting',
          body: roomCode
            ? `${hostName} is waiting for you to ready up in Room ${roomCode}!`
            : `${hostName} is waiting for you to ready up in the lobby!`,
          data: {
            type: this.notificationTypes.LOBBY_READY_REMINDER,
            roomCode,
            hostName,
          },
          ...(Platform.OS === 'android' ? { channelId: 'lobby' } : {}),
          sound: settings.sound ? 'default' : null,
        },
        trigger: null,
      });
      return true;
    } catch (error) {
      console.error('Error sending ready reminder notification:', error);
      return false;
    }
  }

  async sendFriendRequestNotification(requestData) {
    try {
      const settings = await this.getNotificationSettings();
      if (!settings.friendRequests) return;

      if (await this.isQuietTime()) {
        const quietEndTime = await this.getQuietEndTime();
        await this.scheduleNotificationForTime(
          requestData,
          this.notificationTypes.FRIEND_REQUEST,
          quietEndTime
        );
        return;
      }

      await Notifications.scheduleNotificationAsync({
        content: {
          title: '👋 New Friend Request',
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
      const settings = await this.getNotificationSettings();
      if (!settings.challenges) return;

      if (await this.isQuietTime()) {
        const quietEndTime = await this.getQuietEndTime();
        await this.scheduleNotificationForTime(
          challengeData,
          this.notificationTypes.CHALLENGE_RECEIVED,
          quietEndTime
        );
        return;
      }

      await Notifications.scheduleNotificationAsync({
        content: {
          title: '⚔️ Challenge Request!',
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
      const settings = await this.getNotificationSettings();
      if (!settings.challengeReminders) return;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: '⏳ Pending Challenge',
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
    const { type, ...data } = response.notification.request.content.data || {};

    switch (type) {
      case this.notificationTypes.FRIEND_REQUEST:
        this.navigateToFriendRequests(data.requestId);
        break;
      case this.notificationTypes.CHALLENGE_RECEIVED:
      case this.notificationTypes.CHALLENGE_REMINDER:
        this.navigateToChallenge(data.challengeId);
        break;
      case this.notificationTypes.LOBBY_READY_REMINDER:
        break;
      default:
        this.navigateToHome();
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
      return this.getDefaultSettings();
    }
  }

  async updateNotificationSettings(settings) {
    try {
      await AsyncStorage.setItem('notificationSettings', JSON.stringify(settings));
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

  async isQuietTime() {
    const settings = await this.getNotificationSettings();
    if (!settings.quietHoursEnabled) return false;

    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();
    const startTime = this.parseTimeString(settings.quietHoursStart);
    const endTime = this.parseTimeString(settings.quietHoursEnd);

    if (startTime <= endTime) {
      return currentTime >= startTime && currentTime <= endTime;
    }
    return currentTime >= startTime || currentTime <= endTime;
  }

  async getQuietEndTime() {
    const settings = await this.getNotificationSettings();
    const today = new Date();
    const [hours, minutes] = settings.quietHoursEnd.split(':').map(Number);

    const endTime = new Date(today);
    endTime.setHours(hours, minutes, 0, 0);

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
      const content =
        type === this.notificationTypes.FRIEND_REQUEST
          ? {
              title: '👋 New Friend Request',
              body: `${data.fromUsername} wants to be your friend`,
              data: {
                type: this.notificationTypes.FRIEND_REQUEST,
                requestId: data.requestId,
                fromUserId: data.fromUserId,
                fromUsername: data.fromUsername,
              },
            }
          : {
              title: '⚔️ Challenge Request!',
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
      return { alertsAllowed: false, soundsAllowed: false, badgesAllowed: false };
    }
  }

  async clearAllNotifications() {
    await Notifications.cancelAllScheduledNotificationsAsync();
  }

  async clearChallengeNotifications(challengeId) {
    const scheduledNotifications = await Notifications.getAllScheduledNotificationsAsync();
    const challengeNotifications = scheduledNotifications.filter(
      (notification) => notification.content.data?.challengeId === challengeId
    );

    for (const notification of challengeNotifications) {
      await Notifications.cancelScheduledNotificationAsync(notification.identifier);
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
      this.notificationListener.remove();
    }
    if (this.responseListener) {
      this.responseListener.remove();
    }
  }
}

export const notificationManager = new NotificationManager();
