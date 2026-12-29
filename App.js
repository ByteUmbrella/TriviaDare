import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, BackHandler, Platform, ToastAndroid, useWindowDimensions } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';

import { GameProvider } from './Context/GameContext';
import { SettingsProvider } from './Context/Settings';
import { CustomDaresProvider } from './Context/CustomDaresContext';
import { PowerUpProvider } from './Context/PowerUp';
import { FirebaseProvider } from './Context/multiplayer/FirebaseContext';
import { ThemeProvider } from './Context/Holiday/ThemeContext';
import MultiplayerGameFlow from './Context/multiplayer/MultiplayerGameFlow';

import HomeScreen from './screens/HomeScreen';
import FriendsScreen from './screens/FriendsScreen';
import TriviaPackSelectionScreen from './screens/TriviaPackSelectionScreen';
import DifficultyDareSelectionScreen from './screens/DifficultyDareSelectionScreen';
import QuestionScreen from './screens/QuestionScreen';
import DarePackSelectionScreen from './screens/DarePackSelectionScreen';
import GameConfirmationScreen from './screens/GameConfirmationScreen';
import DareOnlyScreen from './screens/DareOnlyScreen';
import ResultsScreen from './screens/ResultsScreen';
import EndGameScreen from './screens/EndGameScreen';
import WinnerTransitionScreen from './screens/WinnerTransitionScreen';
import PendingDaresScreen from './screens/PendingDaresScreen';
import ConnectionScreen from './screens/multiplayer/ConnectionScreen';
import LobbyScreen from './screens/multiplayer/LobbyScreen';
import MultiplayerQuestionScreen from './screens/multiplayer/MultiplayerQuestionScreen';
import SoloBlitzScreen from './screens/SoloBlitzScreen';

import VideoSplashScreen from './VideoSplashScreen';

import revenueCatManager from './Context/RevenueCatManager';
import { notificationManager } from './config/NotificationManager';

if (Platform.OS === 'android') {
  const originalToastAndroid = { ...ToastAndroid };

  global.enableToasts = () => {
    ToastAndroid.show = originalToastAndroid.show;
    ToastAndroid.showWithGravity = originalToastAndroid.showWithGravity;
    ToastAndroid.showWithGravityAndOffset = originalToastAndroid.showWithGravityAndOffset;
  };

  global.disableToasts = () => {
    ToastAndroid.show = () => {};
    ToastAndroid.showWithGravity = () => {};
    ToastAndroid.showWithGravityAndOffset = () => {};
  };
}

const Stack = createNativeStackNavigator();
SplashScreen.preventAutoHideAsync().catch(() => {});

const AppContent = () => {
  useEffect(() => {
    if (Platform.OS === 'android') {
      const backHandler = BackHandler.addEventListener('hardwareBackPress', () => false);
      return () => backHandler.remove();
    }
  }, []);

  return (
    <Stack.Navigator
      screenOptions={{
        animation: Platform.OS === 'android' ? 'fade_from_bottom' : undefined,
        gestureEnabled: true,
        headerShown: false,
        contentStyle: {
          backgroundColor: '#000b11',
        },
      }}
    >
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="FriendsScreen" component={FriendsScreen} />
      <Stack.Screen name="TriviaPackSelection" component={TriviaPackSelectionScreen} />
      <Stack.Screen name="GameConfirmation" component={GameConfirmationScreen} />
      <Stack.Screen name="DarePackSelectionScreen" component={DarePackSelectionScreen} />
      <Stack.Screen name="DareOnlyScreen" component={DareOnlyScreen} />
      <Stack.Screen name="DifficultyDareSelection" component={DifficultyDareSelectionScreen} />
      <Stack.Screen name="QuestionScreen" component={QuestionScreen} />
      <Stack.Screen name="ResultsScreen" component={ResultsScreen} />
      <Stack.Screen name="PendingDares" component={PendingDaresScreen} />
      <Stack.Screen name="EndGameScreen" component={EndGameScreen} />
      <Stack.Screen name="WinnerTransition" component={WinnerTransitionScreen} />
      <Stack.Screen name="MultiplayerConnection" component={ConnectionScreen} />
      <Stack.Screen name="LobbyScreen" component={LobbyScreen} />
      <Stack.Screen name="MultiplayerQuestionScreen" component={MultiplayerQuestionScreen} />
      <Stack.Screen name="SoloBlitzScreen" component={SoloBlitzScreen} />

    </Stack.Navigator>
  );
};

const App = () => {
  const [appIsReady, setAppIsReady] = useState(false);
  const [videoFinished, setVideoFinished] = useState(false);
  const [showMainApp, setShowMainApp] = useState(false);
  const { height, width } = useWindowDimensions();
  const navigationRef = useRef(null);
  const videoFinishedOnceRef = useRef(false);

  const [fontsLoaded] = useFonts({
    Thelamonblack: require('./assets/Fonts/Thelamonblack.ttf'),
  });

  useEffect(() => {
    async function prepare() {
      try {
        await initializeNotifications();

        try {
          await revenueCatManager.initialize();
        } catch (revenueCatError) {
          console.error('RevenueCat error:', revenueCatError);
        }

        await SplashScreen.hideAsync();
      } catch (e) {
        console.warn('App initialization error:', e);
      } finally {
        setAppIsReady(true);
      }
    }

    prepare();

    return () => {
      try {
        revenueCatManager.cleanup();
      } catch (error) {
        console.error('Cleanup error:', error);
      }
    };
  }, []);

  const initializeNotifications = async () => {
    try {
      const permissions = await notificationManager.checkPermissions();
      if (!permissions.alert) {
        await notificationManager.requestPermissions();
      }
    } catch (error) {
      console.error('Notification initialization error:', error);
    }
  };

  useEffect(() => {
    if (appIsReady && videoFinished) {
      setShowMainApp(true);
    }
  }, [appIsReady, videoFinished]);

  const handleNavigationReady = useCallback(() => {
    notificationManager.navigateToFriendRequests = (requestId) => {
      navigationRef.current?.navigate('FriendsScreen', {
        highlightRequestId: requestId,
      });
    };

    notificationManager.navigateToChallenge = (challengeId) => {
      navigationRef.current?.navigate('GameConfirmation', {
        challengeId,
      });
    };

    notificationManager.navigateToHome = () => {
      navigationRef.current?.navigate('Home');
    };
  }, []);

  useEffect(() => {
    if (__DEV__) {
      global.debugRevenueCatStatus = async () => {
        try {
          await revenueCatManager.debugRevenueCatStatus();
        } catch (error) {
          console.error('Debug status failed:', error);
        }
      };

      global.testRevenueCatPurchase = async (productId = revenueCatManager.PRODUCT_IDS.DARES_BAR) => {
        try {
          await revenueCatManager.purchaseProductWithCallback(productId, (result) => {
            console.log('Purchase result:', result);
          });
        } catch (error) {
          console.error('Purchase failed:', error);
        }
      };

      global.restoreRevenueCatPurchases = async () => {
        try {
          await revenueCatManager.restorePurchases();
        } catch (error) {
          console.error('Restore failed:', error);
        }
      };

      global.getAllPacksStatus = async () => {
        try {
          await revenueCatManager.getAllPacksStatus();
        } catch (error) {
          console.error('Status check failed:', error);
        }
      };

      global.testFriendRequest = async () => {
        await notificationManager.sendFriendRequestNotification({
          requestId: 'test_req_123',
          fromUserId: 'test_user',
          fromUsername: 'TestUser',
        });
      };

      global.testChallenge = async () => {
        await notificationManager.sendChallengeNotification({
          challengeId: 'test_challenge_123',
          fromUserId: 'test_user',
          fromUsername: 'TestUser',
          packId: 'test_pack',
          packName: 'Test Quiz Pack',
        });
      };

      global.debugIAPStatus = global.debugRevenueCatStatus;
      global.restorePurchases = global.restoreRevenueCatPurchases;
    }
  }, []);

  const handleVideoFinish = useCallback(() => {
    if (videoFinishedOnceRef.current) return;
    videoFinishedOnceRef.current = true;
    setVideoFinished(true);
  }, []);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <>
      <StatusBar
        style="light"
        backgroundColor={Platform.OS === 'android' ? '#1a1a2e' : 'transparent'}
        translucent={Platform.OS === 'ios'}
      />

      <SafeAreaProvider>
        <View
          style={{
            flex: 1,
            width,
            height,
            backgroundColor: '#000000',
          }}
        >
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width,
              height,
              backgroundColor: '#1a1a2e',
            }}
          >
                        <ThemeProvider>
              <SettingsProvider>
                <CustomDaresProvider>
                  <FirebaseProvider>
                    <GameProvider>
                      <PowerUpProvider>
                        <NavigationContainer ref={navigationRef} onReady={handleNavigationReady}>
                          <AppContent />
                          <MultiplayerGameFlow />
                        </NavigationContainer>
                      </PowerUpProvider>
                    </GameProvider>
                  </FirebaseProvider>
                </CustomDaresProvider>
              </SettingsProvider>
            </ThemeProvider>

          </View>

          {!showMainApp && (
            <View
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width,
                height,
                backgroundColor: 'black',
                zIndex: 999,
              }}
            >
              <VideoSplashScreen onFinish={handleVideoFinish} />
            </View>
          )}
        </View>
      </SafeAreaProvider>
    </>
  );
};

export default App;