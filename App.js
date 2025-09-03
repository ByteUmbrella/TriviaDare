import React, { useState, useEffect, useRef } from 'react';
import { View, BackHandler, Platform, Dimensions, ToastAndroid } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GameProvider } from './Context/GameContext';
import { SettingsProvider } from './Context/Settings';
import { CustomDaresProvider } from './Context/CustomDaresContext';
import { PowerUpProvider } from './Context/PowerUp';
import { FirebaseProvider } from './Context/multiplayer/FirebaseContext';
import { BluetoothProvider } from './Context/multiplayer/DummyBluetoothContext';
import { ThemeProvider } from './Context/Holiday/ThemeContext'; // Add this import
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
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import ConnectionScreen from './screens/multiplayer/ConnectionScreen';
import LobbyScreen from './screens/multiplayer/LobbyScreen';
import MultiplayerQuestionScreen from './screens/multiplayer/MultiplayerQuestionScreen';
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
SplashScreen.preventAutoHideAsync();

const TriviaPackSelectionWrapper = (props) => {
  return <TriviaPackSelectionScreen {...props} />;
};

const AppContent = ({ navigationRef }) => {
  useEffect(() => {
    if (Platform.OS === 'android') {
      const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
        return false;
      });
      return () => backHandler.remove();
    }
  }, []);

  useEffect(() => {
    if (navigationRef?.current) {
      notificationManager.navigateToFriendRequests = (requestId) => {
        navigationRef.current?.navigate('FriendsScreen', { 
          highlightRequestId: requestId 
        });
      };

      notificationManager.navigateToChallenge = (challengeId) => {
        navigationRef.current?.navigate('GameConfirmation', { 
          challengeId: challengeId 
        });
      };

      notificationManager.navigateToHome = () => {
        navigationRef.current?.navigate('Home');
      };
    }
  }, [navigationRef]);

  return (
    <Stack.Navigator
      screenOptions={{
        animation: Platform.OS === 'android' ? 'fade_from_bottom' : undefined,
        gestureEnabled: true,
        headerShown: false,
        contentStyle: { 
          backgroundColor: '#000b11',
        }
      }}
    >
      <Stack.Screen 
        name="Home" 
        component={HomeScreen} 
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="FriendsScreen" 
        component={FriendsScreen} 
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="TriviaPackSelection" 
        component={TriviaPackSelectionWrapper}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="GameConfirmation"
        component={GameConfirmationScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="DarePackSelectionScreen" 
        component={DarePackSelectionScreen} 
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="DareOnlyScreen" 
        component={DareOnlyScreen} 
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="DifficultyDareSelection" 
        component={DifficultyDareSelectionScreen} 
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="QuestionScreen" 
        component={QuestionScreen} 
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="ResultsScreen" 
        component={ResultsScreen} 
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="PendingDares" 
        component={PendingDaresScreen} 
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="EndGameScreen" 
        component={EndGameScreen} 
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="WinnerTransition" 
        component={WinnerTransitionScreen} 
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="MultiplayerConnection" 
        component={ConnectionScreen}
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="LobbyScreen" 
        component={LobbyScreen}
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="MultiplayerQuestionScreen" 
        component={MultiplayerQuestionScreen}
        options={{ headerShown: false }} 
      />
    </Stack.Navigator>
  );
};

const App = () => {
  const [appIsReady, setAppIsReady] = useState(false);
  const [videoFinished, setVideoFinished] = useState(false);
  const [showMainApp, setShowMainApp] = useState(false);
  const { height, width } = Dimensions.get('window');
  const navigationRef = useRef();
  
  const [fontsLoaded] = useFonts({
    'Thelamonblack': require('./assets/Fonts/Thelamonblack.ttf'),
  });

  useEffect(() => {
    async function prepare() {
      try {
        await initializeNotifications();
        
        try {
          const initResult = await revenueCatManager.initialize();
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
          const result = await revenueCatManager.purchaseProductWithCallback(productId, (result) => {
            console.log('Purchase result:', result);
          });
        } catch (error) {
          console.error('Purchase failed:', error);
        }
      };
      
      global.restoreRevenueCatPurchases = async () => {
        try {
          const result = await revenueCatManager.restorePurchases();
        } catch (error) {
          console.error('Restore failed:', error);
        }
      };
      
      global.getAllPacksStatus = async () => {
        try {
          const status = await revenueCatManager.getAllPacksStatus();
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

  const handleVideoFinish = () => {
    setVideoFinished(true);
  };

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
        <View style={{ 
          flex: 1,
          width: width,
          height: height,
          backgroundColor: '#000000'
        }}>
          
          <View style={{ 
            position: 'absolute',
            top: 0,
            left: 0,
            width: width,
            height: height,
            backgroundColor: '#1a1a2e'
          }}>
            <ThemeProvider>
              <SettingsProvider>
                <CustomDaresProvider>
                    <GameProvider>
                      <PowerUpProvider>
                        <NavigationContainer ref={navigationRef}>
                          <FirebaseProvider>
                            <AppContent navigationRef={navigationRef} />
                            <MultiplayerGameFlow />
                          </FirebaseProvider>
                        </NavigationContainer>
                      </PowerUpProvider>
                    </GameProvider>
                </CustomDaresProvider>
              </SettingsProvider>
            </ThemeProvider>
          </View>

          <View style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: width,
            height: height,
            backgroundColor: 'black',
            zIndex: showMainApp ? -1 : 999,
            opacity: showMainApp ? 0 : 1
          }}>
            <VideoSplashScreen onFinish={handleVideoFinish} />
          </View>
          
        </View>
      </SafeAreaProvider>
    </>
  );
};

export default App;