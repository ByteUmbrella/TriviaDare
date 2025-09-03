import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  TextInput,
  Alert,
  ActivityIndicator,
  Platform,
  ToastAndroid,
  ImageBackground,
  Animated,
  Easing,
  Dimensions,
  Modal,
  TouchableWithoutFeedback
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AntDesign, MaterialCommunityIcons, FontAwesome, Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useFirebase } from '../../Context/multiplayer/FirebaseContext';
import { useGame, TIMER_CONFIGS } from '../../Context/GameContext';
import { loadPackQuestions } from '../../Context/triviaPacks';
import * as Haptics from 'expo-haptics';
import GameshowCountdown from '../UI/GameshowCountdown'; // Import the new countdown component

// Get screen dimensions
const { width, height } = Dimensions.get('window');

// Game mode configurations
const GAME_MODES = {
  TriviaDARE: { 
    label: "TriviaDARE", 
    description: "Trivia + Dares (Local Players)",
    icon: "emoticon-devil",
    color: "#FF6B35"
  },
  TriviaONLY: { 
    label: "TriviaONLY", 
    description: "Pure Trivia (Remote OK)",
    icon: "head-question",
    color: "#4CAF50"
  }
};

// Maximum number of players allowed
const MAX_PLAYERS = 4;
const MAX_CHALLENGE_PLAYERS = 2;

// For animated effects
const PLAYER_COLORS = [
  '#FFD700', // Gold
  '#4CAF50', // Green
  '#2196F3', // Blue
  '#9C27B0', // Purple
  '#FF5722', // Deep Orange
  '#00BCD4', // Cyan
  '#FF9800', // Orange
  '#E91E63', // Pink
];

const LobbyScreen = ({ navigation, route }) => {
  // Get Firebase context
  const firebase = useFirebase();
  
  // 1. UPDATED: Extract challenge parameters from route
  const { 
    isHost = false, 
    roomCode, 
    selectedPack: routeSelectedPack, 
    packName: routePackName,
    isChallenge = false,        // NEW: Challenge mode flag
    challengeId = null,         // NEW: Challenge ID
    autoJoin = false            // NEW: Auto-join flag
  } = route.params || {};
  
  // Access game context
  const gameContext = useGame();
  
  // Use ref to track if sync has been performed
  const syncPerformedRef = useRef(false);
  
  // Animation values - separated by useNativeDriver type
  const spinAnim = useRef(new Animated.Value(0)).current;
  const staticLightsAnim = 0.1; // Reduced opacity for better touch handling

  // 🚀 NEW: State for TriviaDARE visibility and room code press detection
  const [triviaDareVisible, setTriviaDareVisible] = useState(false);
  const [pressTimer, setPressTimer] = useState(null);
  const [pressStartTime, setPressStartTime] = useState(null);

  // 2. ADD: Challenge mode state
  const [isChallengeMode, setIsChallengeMode] = useState(isChallenge);
  const [currentChallengeId, setCurrentChallengeId] = useState(challengeId);

  // Local state
  const [editingPlayer, setEditingPlayer] = useState(null);
  const [editedName, setEditedName] = useState('');
  const [isReady, setIsReady] = useState(false);
  const [allPlayersReady, setAllPlayersReady] = useState(false);
  const [isGameStarting, setIsGameStarting] = useState(false);
  const [usedNames, setUsedNames] = useState([]);
  const [selectedPackName, setSelectedPackName] = useState(routePackName || '');
  const [selectedPack, setSelectedPack] = useState(routeSelectedPack || null);
  const [showPlayerLimitWarning, setShowPlayerLimitWarning] = useState(false);
  const [playerAnimations, setPlayerAnimations] = useState({});
  const [countdown, setCountdown] = useState(null);
  const [removedByHost, setRemovedByHost] = useState(false);

  // Get all players and the current user from Firebase
  const players = firebase?.players || {};
  const user = firebase?.user;
  const gameState = firebase?.gameState || {};
  const currentUserIsHost = isHost || (gameState?.hostId === user?.uid);

  // 3. FIXED: Auto-join effect for challenges using connectToRoom
  useEffect(() => {
    const handleChallengeAutoJoin = async () => {
      if (autoJoin && roomCode && firebase && !firebase.currentRoom) {
        console.log('[LobbyScreen] 🎯 Auto-joining challenge room:', roomCode);
        
        try {
          let result;
          
          if (isHost) {
            // For challenger (host), connect to existing room
            result = await firebase.connectToRoom(roomCode);
          } else {
            // For accepter, join the room
            result = await firebase.joinChallengeRoom(roomCode);
          }
          
          if (result.success) {
            console.log('[LobbyScreen] ✅ Successfully auto-joined challenge room');
          } else {
            throw new Error(result.error);
          }
          
        } catch (error) {
          console.error('[LobbyScreen] ❌ Error auto-joining challenge room:', error);
          Alert.alert(
            'Connection Error',
            'Failed to join the challenge room. Please try again.',
            [{ text: 'OK', onPress: () => navigation.goBack() }]
          );
        }
      }
    };

    // Small delay to ensure Firebase context is ready
    if (autoJoin && roomCode) {
      setTimeout(handleChallengeAutoJoin, 500);
    }
  }, [autoJoin, roomCode, firebase, isHost]);

  // 🚀 UPDATED: Initialize default game settings with TriviaONLY as default
  useEffect(() => {
    // If we're the host and no game settings exist, initialize them
    if (currentUserIsHost && firebase && firebase.updateGameState && !gameState?.gameSettings) {
      console.log('[LobbyScreen] 🎮 Initializing default game settings as host (TriviaONLY default)');
      
      firebase.updateGameState({
        gameSettings: {
          gameMode: 'TriviaONLY', // 🚀 CHANGED: Default to TriviaONLY instead of TriviaDARE
          timeLimit: 30,
          rounds: 5
        }
      }).catch(error => {
        console.error('[LobbyScreen] ❌ Error initializing game settings:', error);
      });
    }
  }, [currentUserIsHost, firebase, gameState?.gameSettings]);

  // 6. UPDATE: Challenge mode game settings (more aggressive for 1v1)
  useEffect(() => {
    if (currentUserIsHost && isChallengeMode && firebase && firebase.updateGameState && !gameState?.gameSettings) {
      console.log('[LobbyScreen] 🎯 Initializing challenge game settings');
      
      firebase.updateGameState({
        gameSettings: {
          gameMode: 'TriviaONLY', // Challenges default to TriviaONLY
          timeLimit: 15,          // Faster pace for 1v1
          rounds: 5              // Standard rounds
        }
      }).catch(error => {
        console.error('[LobbyScreen] ❌ Error initializing challenge settings:', error);
      });
    }
  }, [currentUserIsHost, isChallengeMode, firebase, gameState?.gameSettings]);

  // 🚀 NEW: Room code press handlers
  const handleRoomCodePressIn = () => {
    const startTime = Date.now();
    setPressStartTime(startTime);
    
    const timer = setTimeout(() => {
      // After 5 seconds, show TriviaDARE option
      setTriviaDareVisible(true);
      setPressTimer(null);
      setPressStartTime(null);
      
      // Haptic feedback
      if (Platform.OS === 'android') {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (error) {
          // Haptics not supported
        }
      }
      
      // Show toast/alert
      if (Platform.OS === 'android') {
        ToastAndroid.show('TriviaDARE mode unlocked!', ToastAndroid.SHORT);
      } else {
        Alert.alert('Developer Mode', 'TriviaDARE mode is now available!', [{ text: 'OK' }]);
      }
    }, 5000);
    
    setPressTimer(timer);
  };

  const handleRoomCodePressOut = () => {
    if (pressTimer) {
      clearTimeout(pressTimer);
      setPressTimer(null);
    }
    setPressStartTime(null);
  };

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (pressTimer) {
        clearTimeout(pressTimer);
      }
    };
  }, [pressTimer]);

  // Handle game data changes
  useEffect(() => {
    if (firebase && firebase.gameState && firebase.gameState.gameData) {
      const { packName, packId, packDisplayName } = firebase.gameState.gameData;
      
      if (packName || packId) {
        setSelectedPack(packId || packName);
        setSelectedPackName(packDisplayName || packName || packId);
      }
    }
  }, [firebase?.gameState?.gameData]);

  // Get player array for easier rendering - memoized to avoid excessive recalculations
  const playerArray = React.useMemo(() => {
    return Object.entries(players).map(([id, player], index) => {
      return {
        id,
        name: player.name,
        isHost: player.isHost,
        ready: player.ready || false,
        isConnected: player.isConnected !== false,
        platform: player.platform || Platform.OS,
        color: PLAYER_COLORS[index % PLAYER_COLORS.length],
        isSimulated: false
      };
    });
  }, [players]);

  // Check if maximum number of players has been reached (dynamic based on challenge mode)
  const maxPlayersForMode = isChallengeMode ? MAX_CHALLENGE_PLAYERS : MAX_PLAYERS;
  const isPlayerLimitReached = playerArray.length >= maxPlayersForMode;

  // 🚀 UPDATED: Get current game settings with TriviaONLY as fallback
  const gameSettings = React.useMemo(() => {
    const settings = gameState?.gameSettings || {};
    
    // 🚀 UPDATED: Default to TriviaONLY instead of TriviaDARE
    const safeSettings = {
      timeLimit: settings.timeLimit || 30,
      rounds: settings.rounds || 5,
      gameMode: settings.gameMode || 'TriviaONLY' // 🚀 CHANGED: Default to TriviaONLY
    };
    
    console.log('[LobbyScreen] 🎮 Game settings resolved:', safeSettings);
    return safeSettings;
  }, [gameState?.gameSettings]);

  // 🚀 NEW: Filter available game modes based on TriviaDARE visibility
  const availableGameModes = React.useMemo(() => {
    if (triviaDareVisible) {
      return GAME_MODES; // Show all modes
    } else {
      // Only show TriviaONLY
      return {
        TriviaONLY: GAME_MODES.TriviaONLY
      };
    }
  }, [triviaDareVisible]);

  // Create spin transform for icons
  const spin = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  // Start animations when screen loads
  useEffect(() => {
    Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 5000,
        easing: Easing.linear,
        useNativeDriver: true
      })
    ).start();
  }, []);
    
  // Track new players and animate their entrance
  useEffect(() => {
    const prevLength = Object.keys(playerAnimations).length;
    
    if (playerArray.length > prevLength) {
      const newPlayerEntries = {};
      
      playerArray.forEach(player => {
        if (!playerAnimations[player.id]) {
          newPlayerEntries[player.id] = {
            translateX: new Animated.Value(-300),
            opacity: new Animated.Value(0)
          };
          
          Animated.spring(newPlayerEntries[player.id].translateX, {
            toValue: 0,
            friction: 6,
            tension: 40,
            useNativeDriver: true
          }).start();
          
          Animated.timing(newPlayerEntries[player.id].opacity, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true
          }).start();
          
          if (Platform.OS === 'android') {
            try {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            } catch (error) {
              // Haptics not supported
            }
          }
        }
      });
      
      if (Object.keys(newPlayerEntries).length > 0) {
        setPlayerAnimations(prev => ({...prev, ...newPlayerEntries}));
      }
    }
  }, [playerArray]);

  // Listen for player removed status
  useEffect(() => {
    if (gameState?.removedPlayers && gameState.removedPlayers[user?.uid]) {
      setRemovedByHost(true);
      
      Alert.alert(
        "Removed from Game",
        "The host has removed you from this game.",
        [
          { 
            text: "OK", 
            onPress: () => {
              navigation.navigate('Home');
            }
          }
        ],
        { cancelable: false }
      );
    }
  }, [gameState?.removedPlayers, user?.uid, navigation]);

  // 🚀 FIXED: Listen for game state changes - improved countdown synchronization
  useEffect(() => {
    // Only non-host players should listen for game start
    if (!currentUserIsHost && gameState?.gameStatus === 'playing' && !isGameStarting) {
      // 🚀 ENHANCED: Check if countdown has finished AND game is marked as playing
      const countdownFinished = !gameState.countdown || !gameState.countdown.inProgress;
      
      if (countdownFinished) {
        console.log('[LobbyScreen] 🎮 Game started, non-host navigating to question screen');
        setIsGameStarting(true);
        
        if (Platform.OS === 'android') {
          ToastAndroid.show('Game starting!', ToastAndroid.SHORT);
        }
        
        // Navigate to question screen
        setTimeout(() => {
          navigation.navigate('MultiplayerQuestionScreen', {
            selectedPack: gameState.gameData?.packName,
            packName: gameState.gameData?.packDisplayName || gameState.gameData?.packName,
            numberOfQuestions: gameState.gameSettings?.rounds || 5,
            timeLimit: gameState.gameSettings?.timeLimit || 30,
            gameMode: gameState.gameSettings?.gameMode || 'TriviaONLY' // 🚀 UPDATED: Default fallback
          });
        }, 300);
      } else {
        console.log('[LobbyScreen] 🕒 Game status is playing but countdown still in progress, waiting...');
      }
    }
  }, [gameState?.gameStatus, gameState?.countdown?.inProgress, currentUserIsHost, navigation, isGameStarting, gameState]);

  // 🚀 FIXED: Updated player limit warning - Skip for challenge mode
  useEffect(() => {
    // Skip player limit warnings for challenge mode since UI elements are hidden
    if (isPlayerLimitReached && currentUserIsHost && !showPlayerLimitWarning && !isChallengeMode) {
      setShowPlayerLimitWarning(true);
      const limitMessage = `The maximum of ${MAX_PLAYERS} players has been reached. No more players can join this game.`;
      
      Alert.alert(
        "Player Limit Reached",
        limitMessage,
        [{ text: "OK", onPress: () => setShowPlayerLimitWarning(false) }]
      );
    }
  }, [isPlayerLimitReached, currentUserIsHost, showPlayerLimitWarning, isChallengeMode]);

  // Check for pack info from route params when returning from TriviaPackSelection
  useEffect(() => {
    if (route.params?.selectedPack) {
      setSelectedPack(route.params.selectedPack);
      setSelectedPackName(route.params.packName || route.params.selectedPack);
      
      if (firebase && firebase.updateGameState && currentUserIsHost) {
        firebase.updateGameState({
          gameData: {
            ...firebase.gameState?.gameData,
            packName: route.params.selectedPack,
            packId: route.params.selectedPack,
            packDisplayName: route.params.packName || route.params.selectedPack
          }
        }).catch(error => {
          console.error('Error updating Firebase with pack selection:', error);
        });
      }
    }
  }, [route.params?.selectedPack, route.params?.packName, firebase, currentUserIsHost]);

  // Check for pack info in Firebase gameState
  useEffect(() => {
    if (gameState?.gameData?.packName && !selectedPack) {
      setSelectedPack(gameState.gameData.packName);
      setSelectedPackName(gameState.gameData.packDisplayName || gameState.gameData.packName);
    }
  }, [gameState?.gameData]);

  // Sync players between contexts
  useEffect(() => {
    if (gameContext && !syncPerformedRef.current && playerArray.length > 0) {
      const playerNames = playerArray.map(player => player.name);
      
      if (playerNames.length > 0 && gameContext.setPlayers) {
        gameContext.setPlayers(playerNames);
        syncPerformedRef.current = true;
      }
    }
  }, [gameContext, playerArray]);

  // Check if all players are ready
  const checkAllPlayersReady = useCallback(() => {
    if (playerArray.length > 1) {
      const allReady = playerArray.every(player => 
        player.isHost || player.ready
      );
      setAllPlayersReady(allReady);
    } else {
      setAllPlayersReady(false);
    }
    
    setUsedNames(playerArray.map(player => player.name));
    
    const myPlayer = playerArray.find(player => player.id === user?.uid);
    if (myPlayer) {
      setIsReady(myPlayer.ready || false);
    }
  }, [playerArray, user?.uid]);

  useEffect(() => {
    checkAllPlayersReady();
  }, [checkAllPlayersReady]);

  const startCountdown = () => {
    if (countdown !== null) {
      return;
    }
    
    if (currentUserIsHost && firebase) {
      if (typeof firebase.updateGameState === 'function') {
        // 🚀 FIXED: Start countdown at 5 seconds
        firebase.updateGameState({
          countdown: {
            value: 5,
            startTimestamp: new Date().toISOString(),
            inProgress: true
          }
        }).catch(error => {
          console.error('Error starting countdown:', error);
          setIsGameStarting(false);
        });
      } else {
        console.error("Firebase updateGameState function not available");
        setIsGameStarting(false);
        Alert.alert('Connection Error', 'Unable to start game. Please try again.');
        return;
      }
    }
    
    // 🚀 FIXED: Start local countdown at 5
    setCountdown(5);
  };
  
  // Monitor Firebase countdown state
  useEffect(() => {
    if (!firebase || !gameState) return;
    
    console.log('[LobbyScreen] 🔍 Checking countdown state:', {
      hasCountdown: !!gameState.countdown,
      inProgress: gameState.countdown?.inProgress,
      value: gameState.countdown?.value,
      isGameStarting: isGameStarting
    });
    
    if (gameState.countdown && gameState.countdown.inProgress) {
      const countdownValue = gameState.countdown.value;
      
      console.log('[LobbyScreen] 🕒 Countdown ACTIVE from Firebase:', countdownValue);
      
      setIsGameStarting(true);
      setCountdown(countdownValue);
      
      let timeOffset = 0;
      if (gameState.countdown.startTimestamp) {
        const startTime = new Date(gameState.countdown.startTimestamp);
        const currentTime = new Date();
        timeOffset = Math.floor((currentTime - startTime) / 1000);
      }
      
      let adjustedCountdown = Math.max(countdownValue - timeOffset, 0);
      
      if (adjustedCountdown < countdownValue && adjustedCountdown > 0) {
        console.log('[LobbyScreen] ⏰ Adjusting countdown:', adjustedCountdown);
        setCountdown(adjustedCountdown);
      }
      
      if (adjustedCountdown <= 0) {
        console.log('[LobbyScreen] ⏰ Countdown completed, showing GO! animation');
        setCountdown(0); // Show GO! animation, navigation will happen when animation completes
        return;
      }
      
      // 🚀 FIXED: Updated sequence for 5-second countdown
      const timer1 = setTimeout(() => {
        console.log('[LobbyScreen] ⏰ Countdown: 4');
        setCountdown(4);
        
        const timer2 = setTimeout(() => {
          console.log('[LobbyScreen] ⏰ Countdown: 3');
          setCountdown(3);
          
          const timer3 = setTimeout(() => {
            console.log('[LobbyScreen] ⏰ Countdown: 2');
            setCountdown(2);
            
            const timer4 = setTimeout(() => {
              console.log('[LobbyScreen] ⏰ Countdown: 1');
              setCountdown(1);
              
              const timer5 = setTimeout(() => {
                console.log('[LobbyScreen] ⏰ Countdown: 0 (GO!)');
                setCountdown(0); // Show GO! animation but don't navigate yet
                // Navigation will happen when GameshowCountdown animation completes
              }, 1000);
              
              return () => clearTimeout(timer5);
            }, 1000);
            
            return () => clearTimeout(timer4);
          }, 1000);
          
          return () => clearTimeout(timer3);
        }, 1000);
        
        return () => clearTimeout(timer2);
      }, 1000);
      
      return () => clearTimeout(timer1);
    }
  }, [gameState?.countdown]);

  // Helper function to navigate to game
  const navigateToGame = () => {
    console.log('[LobbyScreen] 🎮 Countdown complete, navigating to game...');
    
    const playerNames = playerArray.map(player => player.name);
    if (gameContext && gameContext.setPlayers) {
      gameContext.setPlayers(playerNames);
    }
    
    // 🚀 FIXED: Host sets gameStatus to 'playing' ONLY when countdown is complete
    if (currentUserIsHost && firebase && firebase.updateGameState) {
      firebase.updateGameState({
        gameData: {
          ...firebase.gameState?.gameData,
          packName: selectedPack,
          packId: selectedPack,
          packDisplayName: selectedPackName
        },
        gameStatus: 'playing', // 🚀 MOVED: Only set to 'playing' when countdown is done
        startedAt: new Date().toISOString(),
        countdown: {
          inProgress: false // 🚀 IMPORTANT: Mark countdown as complete
        }
      }).then(() => {
        console.log('[LobbyScreen] 🎮 Host: Game state updated, navigating...');
        navigation.navigate('MultiplayerQuestionScreen', {
          selectedPack: selectedPack,
          packName: selectedPackName,
          numberOfQuestions: gameSettings.rounds || 5,
          timeLimit: gameSettings.timeLimit || 30,
          gameMode: gameSettings.gameMode || 'TriviaONLY' // 🚀 UPDATED: Default fallback
        });
      }).catch(error => {
        setIsGameStarting(false);
        setCountdown(null);
        console.error('Error updating game state:', error);
        Alert.alert('Error', 'Failed to start the game. Please try again.');
      });
    } else {
      // Non-host players navigate directly
      console.log('[LobbyScreen] 🎮 Non-host: Navigating to game...');
      navigation.navigate('MultiplayerQuestionScreen', {
        selectedPack: selectedPack,
        packName: selectedPackName,
        numberOfQuestions: gameSettings.rounds || 5,
        timeLimit: gameSettings.timeLimit || 30,
        gameMode: gameSettings.gameMode || 'TriviaONLY' // 🚀 UPDATED: Default fallback
      });
    }
  };

  // Function to handle player name editing
  const handleEditName = (item) => {
    setEditingPlayer(item.id);
    setEditedName(item.name);
  };

  // Function to save edited player name
  const handleSaveEdit = async () => {
    if (editedName.trim() === '') {
      Alert.alert('Invalid Name', 'Please enter a valid name.');
      return;
    }

    try {
      await firebase.updatePlayerData({
        name: editedName.trim()
      });
      
      setEditingPlayer(null);
      setEditedName('');
    } catch (error) {
      console.error('Error updating name:', error);
      Alert.alert('Error', 'Failed to update player name');
    }
  };

  // Function to toggle ready status
  const handleToggleReady = async () => {
    if (!user) return;
    
    try {
      await firebase.updatePlayerData({
        ready: !isReady
      });
    } catch (error) {
      console.error('Error toggling ready status:', error);
      Alert.alert('Error', 'Failed to update ready status');
    }
  };

  // Function to handle game mode changes (Host only)
  const handleGameModeChange = async (newGameMode) => {
    if (!currentUserIsHost) return;
    
    try {
      if (newGameMode === 'TriviaDARE') {
        Alert.alert(
          'TriviaDARE Mode',
          'This mode includes dares and is designed for players in the same room. All players will vote on dare completion.',
          [
            { text: 'Cancel', style: 'cancel' },
            { 
              text: 'Continue', 
              onPress: async () => {
                await updateGameMode(newGameMode);
              }
            }
          ]
        );
      } else {
        await updateGameMode(newGameMode);
      }
    } catch (error) {
      console.error('Error updating game mode:', error);
      Alert.alert('Error', 'Failed to update game mode');
    }
  };

  // Helper function to update game mode in Firebase
  const updateGameMode = async (newGameMode) => {
    try {
      // 🚀 UPDATED: Default to TriviaONLY instead of TriviaDARE
      const safeGameMode = newGameMode || 'TriviaONLY';
      const safeTimeLimit = gameSettings.timeLimit || 30;
      const safeRounds = gameSettings.rounds || 5;
      
      console.log('[LobbyScreen] 🎮 Updating game mode:', {
        newGameMode: safeGameMode,
        timeLimit: safeTimeLimit,
        rounds: safeRounds
      });
      
      await firebase.updateGameState({
        gameSettings: {
          gameMode: safeGameMode,
          timeLimit: safeTimeLimit,
          rounds: safeRounds
        }
      });
      
      if (Platform.OS === 'android') {
        ToastAndroid.show(`Mode changed to ${availableGameModes[safeGameMode]?.label || safeGameMode}`, ToastAndroid.SHORT);
      }
    } catch (error) {
      console.error('[LobbyScreen] ❌ Error updating game mode:', error);
      throw error;
    }
  };

  // Function to handle round count changes (Host only)
  const handleRoundsChange = async (newRounds) => {
    if (!currentUserIsHost) return;
    
    try {
      // 🚀 UPDATED: Default to TriviaONLY instead of TriviaDARE
      const safeRounds = Math.max(1, Math.min(20, newRounds || 5));
      const safeGameMode = gameSettings.gameMode || 'TriviaONLY';
      const safeTimeLimit = gameSettings.timeLimit || 30;
      
      console.log('[LobbyScreen] 🎮 Updating rounds:', {
        newRounds: safeRounds,
        gameMode: safeGameMode,
        timeLimit: safeTimeLimit
      });
      
      await firebase.updateGameState({
        gameSettings: {
          gameMode: safeGameMode,
          timeLimit: safeTimeLimit,
          rounds: safeRounds
        }
      });
    } catch (error) {
      console.error('Error updating rounds:', error);
      Alert.alert('Error', 'Failed to update game settings');
    }
  };

  // Function to handle timer selection (Host only)
  const handleTimerSelect = async (seconds) => {
    if (!currentUserIsHost) return;
    
    try {
      // 🚀 UPDATED: Default to TriviaONLY instead of TriviaDARE
      const safeTimeLimit = seconds || 30;
      const safeGameMode = gameSettings.gameMode || 'TriviaONLY';
      const safeRounds = gameSettings.rounds || 5;
      
      console.log('[LobbyScreen] 🎮 Updating timer:', {
        newTimer: safeTimeLimit,
        gameMode: safeGameMode,
        rounds: safeRounds
      });
      
      await firebase.updateGameState({
        gameSettings: {
          gameMode: safeGameMode,
          rounds: safeRounds,
          timeLimit: safeTimeLimit
        }
      });
    } catch (error) {
      console.error('Error updating timer:', error);
      Alert.alert('Error', 'Failed to update game settings');
    }
  };

  // Function to remove a player (Host only)
  const handleRemovePlayer = (playerId, playerName) => {
    if (!currentUserIsHost || playerId === user?.uid) return;

    Alert.alert(
      "Remove Player",
      `Are you sure you want to remove ${playerName} from the game?`,
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Remove", 
          style: "destructive",
          onPress: async () => {
            try {
              const removedPlayers = gameState?.removedPlayers || {};
              removedPlayers[playerId] = true;
              
              await firebase.updateGameState({
                removedPlayers
              });
              
              await firebase.removePlayerFromRoom(playerId);
              
              if (Platform.OS === 'android') {
                ToastAndroid.show(`${playerName} has been removed`, ToastAndroid.SHORT);
              } else {
                Alert.alert("Player Removed", `${playerName} has been removed from the game.`);
              }
            } catch (error) {
              console.error('Error removing player:', error);
              Alert.alert('Error', 'Failed to remove player from the game');
            }
          } 
        }
      ]
    );
  };

  const handleStartGame = async () => {
    if (!currentUserIsHost) return;
    
    if (!selectedPack) {
      navigation.navigate('TriviaPackSelection', { fromMultiplayer: true });
      return;
    }
    
    // Dynamic minimum players check based on challenge mode
    const minPlayers = isChallengeMode ? 2 : 2; // Both modes need at least 2 players
    const maxPlayers = isChallengeMode ? MAX_CHALLENGE_PLAYERS : MAX_PLAYERS;
    
    if (playerArray.length < minPlayers) {
      const message = isChallengeMode 
        ? 'Challenge mode requires exactly 2 players for 1v1 battle.'
        : 'You need at least 2 players to start the game.';
      Alert.alert('Not Enough Players', message);
      return;
    }
    
    if (playerArray.length > maxPlayers) {
      const message = isChallengeMode 
        ? 'Challenge mode is limited to 2 players only.'
        : `Maximum ${maxPlayers} players allowed.`;
      Alert.alert('Too Many Players', message);
      return;
    }
    
    if (!allPlayersReady) {
      Alert.alert('Players Not Ready', 'All players must be ready before starting the game.');
      return;
    }
    
    try {
      setIsGameStarting(true);
      
      // 🚀 FIXED: Load questions and prepare game data first
      console.log('[LobbyScreen] 📚 Loading questions...');
      const questionResult = await loadPackQuestions(selectedPackName, 'easy');
      
      if (!questionResult.success) {
        throw new Error(questionResult.error || 'Failed to load questions');
      }
      
      // Calculate total questions needed for all players
      const totalQuestionsNeeded = gameSettings.rounds * playerArray.length;
      const shuffledQuestions = [...questionResult.data]
        .sort(() => Math.random() - 0.5)
        .slice(0, totalQuestionsNeeded);
      
      console.log(`[LobbyScreen] ✅ Loaded ${shuffledQuestions.length} questions for ${playerArray.length} players (${gameSettings.rounds} rounds each)`);
      
      // Choose the first player
      let firstPlayerId = null;
      for (const player of playerArray) {
        if (!player.isHost) {
          firstPlayerId = player.id;
          break;
        }
      }
      
      if (!firstPlayerId && playerArray.length > 0) {
        firstPlayerId = playerArray[0].id;
      }
      
      // 🚀 UPDATED: Default to TriviaONLY instead of TriviaDARE
      const safeGameMode = gameSettings.gameMode || 'TriviaONLY';
      const safeTimeLimit = gameSettings.timeLimit || 30;
      const safeRounds = gameSettings.rounds || 5;
      
      console.log('[LobbyScreen] 🎮 Game settings:', {
        gameMode: safeGameMode,
        timeLimit: safeTimeLimit,
        rounds: safeRounds,
        packName: selectedPackName
      });
      
      // 🚀 FIXED: Store game data but DON'T start the game yet (don't set gameStatus to 'playing')
      const gameData = {
        gameMode: safeGameMode, // 🚀 UPDATED: Use safe value with TriviaONLY default
        packName: selectedPackName,
        packId: selectedPackName,
        packDisplayName: selectedPackName,
        questions: shuffledQuestions,
        timeLimit: safeTimeLimit, // 🚀 FIXED: Use safe value
        rounds: safeRounds, // 🚀 FIXED: Use safe value
        totalQuestions: shuffledQuestions.length,
        createdAt: new Date().toISOString()
      };
      
      // Store game data and first player WITHOUT setting gameStatus to 'playing'
      await firebase.updateGameState({
        gameData: gameData,
        currentPlayerId: firstPlayerId,
        currentQuestionIndex: 0,
        // 🚀 CRITICAL: Do NOT set gameStatus to 'playing' yet!
        gameStatus: 'waiting' // Keep it as waiting during countdown
      });
      
      console.log('[LobbyScreen] ✅ Game data prepared, starting countdown...');
      
      // Start the countdown - game will start when countdown completes
      startCountdown();
      
    } catch (error) {
      console.error('[LobbyScreen] ❌ Error preparing game:', error);
      setIsGameStarting(false);
      Alert.alert('Error', `Failed to prepare game: ${error.message}`);
    }
  };

  // Function to handle leaving the game
  const handleLeave = () => {
    Alert.alert(
      'Leave Game',
      'Are you sure you want to leave this game?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            try {
              await firebase.leaveRoom();
              navigation.navigate('Home');
            } catch (error) {
              console.error('Error leaving room:', error);
              navigation.navigate('Home');
            }
          }
        }
      ]
    );
  };

  // Add this focus listener to refresh data when returning to screen
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      if (firebase && firebase.currentRoom && firebase.gameState?.gameData) {
        const { packName, packId, packDisplayName } = firebase.gameState.gameData;
        
        if (packId || packName) {
          setSelectedPack(packId || packName);
          setSelectedPackName(packDisplayName || packName || packId);
        }
      }
    });
    
    return unsubscribe;
  }, [navigation, firebase]);

  useEffect(() => {
    if (route.params?.selectedPack) {
      setSelectedPack(route.params.selectedPack);
      setSelectedPackName(route.params.packName || route.params.selectedPack);
    }
  }, [route.params?.selectedPack, route.params?.packName]);

  const handleSelectPack = () => {
    if (!currentUserIsHost) return;
    
    navigation.push('TriviaPackSelection', { 
      fromMultiplayer: true,
      roomCode: firebase?.currentRoom,
      __fromLobby: true, 
      __timestamp: Date.now()
    });
  };

  // Render player platform indicator with animation
  const renderPlatformIndicator = (playerPlatform, playerColor) => {
    const platformToShow = playerPlatform || Platform.OS;
    const iconColor = playerColor || '#FFFFFF';
    
    if (platformToShow === 'ios') {
      return <FontAwesome name="apple" size={14} color={iconColor} style={styles.platformIcon} />;
    } else if (platformToShow === 'android') {
      return <FontAwesome name="android" size={14} color={iconColor} style={styles.platformIcon} />;
    }
    
    return <FontAwesome name="mobile" size={14} color={iconColor} style={styles.platformIcon} />;
  };

  // 4. UPDATE: Challenge mode header display
  const renderChallengeHeader = () => {
    if (!isChallengeMode) return null;
    
    return (
      <View style={styles.challengeHeader}>
        <LinearGradient
          colors={['#FF6B35', '#FF8F65']}
          style={styles.challengeHeaderGradient}
        >
          <MaterialCommunityIcons name="sword-cross" size={20} color="#FFFFFF" />
          <Text style={styles.challengeHeaderText}>⚡ 1v1 CHALLENGE BATTLE ⚡</Text>
          <MaterialCommunityIcons name="sword-cross" size={20} color="#FFFFFF" />
        </LinearGradient>
      </View>
    );
  };

  // 🚀 FIXED: Compact player item rendering for better space utilization
  const renderPlayerItem = ({ item, index }) => {
    const isEditing = editingPlayer === item.id;
    const isCurrentUser = item.id === user?.uid;
    const playerColor = item.color;
    
    const playerAnim = playerAnimations[item.id] || {
      translateX: new Animated.Value(0),
      opacity: new Animated.Value(1)
    };
    
    return (
      <Animated.View 
        style={[
          styles.playerItem,
          {
            backgroundColor: isCurrentUser 
              ? 'rgba(0, 0, 0, 0.7)'
              : 'rgba(0, 0, 0, 0.6)',
            borderLeftWidth: 3,
            borderLeftColor: playerColor,
            transform: [
              { translateX: playerAnim.translateX }
            ],
            opacity: playerAnim.opacity
          }
        ]}
      >
        {item.isHost && (
          <View style={[styles.hostBadge, { backgroundColor: playerColor }]}>
            <Text style={styles.hostBadgeText}>HOST</Text>
          </View>
        )}
        
        {isEditing ? (
          <View style={styles.editNameContainer}>
            <TextInput
              style={styles.editNameInput}
              value={editedName}
              onChangeText={setEditedName}
              autoFocus
              maxLength={15}
            />
            <TouchableOpacity
              style={[styles.saveNameButton, { backgroundColor: playerColor }]}
              onPress={handleSaveEdit}
              activeOpacity={0.7}
            >
              <AntDesign name="check" size={16} color="#FFF" />
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.playerNameAndPlatform}>
              <Text 
                style={[
                  styles.playerName, 
                  item.ready && [styles.playerReady, { color: playerColor }],
                  !item.isConnected && styles.disconnectedPlayer
                ]}
                numberOfLines={1}
              >
                {item.name}
                {!item.isConnected && " (Disconnected)"}
              </Text>
              {renderPlatformIndicator(item.platform, playerColor)}
            </View>
            
            <View style={styles.playerControls}>
              {isCurrentUser && (
                <TouchableOpacity
                  style={styles.editButton}
                  onPress={() => handleEditName(item)}
                  activeOpacity={0.7}
                  hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}
                >
                  <FontAwesome name="pencil" size={14} color={playerColor} />
                </TouchableOpacity>
              )}
              
              {currentUserIsHost && !item.isHost && (
                <TouchableOpacity
                  style={styles.removeButton}
                  onPress={() => handleRemovePlayer(item.id, item.name)}
                  activeOpacity={0.7}
                  hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}
                >
                  <AntDesign name="close" size={14} color="#FF5555" />
                </TouchableOpacity>
              )}
              
              {item.ready && (
                <MaterialCommunityIcons
                  name="check-circle"
                  size={20}
                  color={playerColor}
                  style={styles.readyIcon}
                />
              )}
            </View>
          </>
        )}
      </Animated.View>
    );
  };

  // 🚀 UPDATED: Non-host display uses availableGameModes
  const renderNonHostGameSettings = () => (
    <LinearGradient
      colors={['rgba(0,0,0,0.7)', 'rgba(25,25,112,0.9)']}
      style={styles.bottomContainer}
    >
      <View style={styles.nonHostGameInfo}>
        {/* Current Game Settings */}
        <View style={styles.nonHostHeader}>
          <MaterialCommunityIcons name="information" size={20} color="#FFD700" />
          <Text style={styles.nonHostTitle}>Game Settings</Text>
        </View>
        
        <View style={styles.nonHostContent}>
          {/* Mode and Pack */}
          <View style={styles.nonHostRow}>
            <View style={styles.nonHostItem}>
              <MaterialCommunityIcons 
                name={availableGameModes[gameSettings.gameMode]?.icon || "help-circle"} 
                size={16} 
                color={availableGameModes[gameSettings.gameMode]?.color || "#FFD700"} 
              />
              <Text style={styles.nonHostLabel}>Mode</Text>
              <Text style={styles.nonHostValue}>
                {availableGameModes[gameSettings.gameMode]?.label || 'TriviaONLY'}
              </Text>
            </View>
            
            <View style={styles.nonHostItem}>
              <MaterialCommunityIcons name="cards" size={16} color="#FFD700" />
              <Text style={styles.nonHostLabel}>Pack</Text>
              <Text style={styles.nonHostValue} numberOfLines={1}>
                {selectedPackName || 'TBD'}
              </Text>
            </View>
          </View>

          {/* Questions and Timer */}
          <View style={styles.nonHostRow}>
            <View style={styles.nonHostItem}>
              <MaterialIcons name="quiz" size={16} color="#FFD700" />
              <Text style={styles.nonHostLabel}>Questions</Text>
              <Text style={styles.nonHostValue}>{gameSettings.rounds}</Text>
            </View>
            
            <View style={styles.nonHostItem}>
              <MaterialCommunityIcons name="timer" size={16} color="#FFD700" />
              <Text style={styles.nonHostLabel}>Timer</Text>
              <Text style={styles.nonHostValue}>
                {TIMER_CONFIGS[gameSettings.timeLimit]?.label || `${gameSettings.timeLimit}s`}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Ready Status */}
      {isReady ? (
        <View style={styles.nonHostWaitingContainer}>
          <Animated.View style={{ transform: [{ rotate: spin }], marginRight: 8 }}>
            <MaterialCommunityIcons name="autorenew" size={18} color="#FFD700" />
          </Animated.View>
          <Text style={styles.nonHostWaitingText}>
            Waiting for host to start...
          </Text>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.nonHostReadyButton}
          onPress={handleToggleReady}
          activeOpacity={0.7}
        >
          <LinearGradient
            colors={['#4CAF50', '#2E7D32']}
            style={styles.nonHostReadyGradient}
          >
            <Text style={styles.nonHostReadyText}>I'M READY!</Text>
          </LinearGradient>
        </TouchableOpacity>
      )}
    </LinearGradient>
  );

  // 🚀 REDESIGNED: Ultra-compact host controls to maximize player list space
  const renderHostControls = () => (
    <LinearGradient
      colors={['rgba(0,0,0,0.7)', 'rgba(25,25,112,0.9)']}
      style={styles.bottomContainer}
    >
      {/* Pack Selection - Top Priority */}
      <TouchableOpacity 
        style={styles.compactPackButton} 
        onPress={handleSelectPack}
        activeOpacity={0.7}
      >
        <View style={styles.compactPackContent}>
          <MaterialCommunityIcons name="cards" size={18} color="#FFD700" />
          <View style={styles.compactPackInfo}>
            <Text style={styles.compactPackLabel}>Pack</Text>
            <Text style={styles.compactPackValue} numberOfLines={1}>
              {selectedPackName || 'Select Pack'}
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={18} color="#FFD700" />
        </View>
      </TouchableOpacity>

      {/* Mode & Questions Row - Side by Side */}
      <View style={styles.ultraCompactRow}>
        {/* Game Mode Button */}
        <TouchableOpacity
          style={styles.ultraCompactModeButton}
          onPress={() => {
            const modes = Object.keys(availableGameModes);
            const currentIndex = modes.indexOf(gameSettings.gameMode);
            const nextIndex = (currentIndex + 1) % modes.length;
            handleGameModeChange(modes[nextIndex]);
          }}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons 
            name={availableGameModes[gameSettings.gameMode]?.icon || "help-circle"} 
            size={16} 
            color={availableGameModes[gameSettings.gameMode]?.color || "#FFD700"} 
          />
          <Text style={styles.ultraCompactModeText}>
            {availableGameModes[gameSettings.gameMode]?.label || 'TriviaONLY'}
          </Text>
        </TouchableOpacity>

        {/* Questions Controls */}
        <View style={styles.ultraCompactQuestionsContainer}>
          <Text style={styles.ultraCompactLabel}>Questions</Text>
          <View style={styles.ultraCompactControls}>
            <TouchableOpacity
              style={styles.ultraCompactControlButton}
              onPress={() => handleRoundsChange(Math.max(1, gameSettings.rounds - 1))}
              hitSlop={{top: 5, bottom: 5, left: 5, right: 5}}
              activeOpacity={0.7}
            >
              <AntDesign name="minus" size={12} color="#FFF" />
            </TouchableOpacity>
            <Text style={styles.ultraCompactValue}>{gameSettings.rounds}</Text>
            <TouchableOpacity
              style={styles.ultraCompactControlButton}
              onPress={() => handleRoundsChange(Math.min(20, gameSettings.rounds + 1))}
              hitSlop={{top: 5, bottom: 5, left: 5, right: 5}}
              activeOpacity={0.7}
            >
              <AntDesign name="plus" size={12} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Timer Section - Full Width */}
      <View style={styles.ultraCompactTimerSection}>
        <Text style={styles.ultraCompactLabel}>Timer</Text>
        <View style={styles.ultraCompactTimerControls}>
          {Object.keys(TIMER_CONFIGS).map(seconds => (
            <TouchableOpacity
              key={seconds}
              style={[
                styles.ultraCompactTimerButton,
                gameSettings.timeLimit === parseInt(seconds) && styles.ultraCompactTimerButtonSelected
              ]}
              onPress={() => handleTimerSelect(parseInt(seconds))}
              activeOpacity={0.7}
            >
              <Text style={[
                styles.ultraCompactTimerText,
                gameSettings.timeLimit === parseInt(seconds) && styles.ultraCompactTimerTextSelected
              ]}>
                {TIMER_CONFIGS[seconds].label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Start Button */}
      <TouchableOpacity
        style={[
          styles.startButton,
          (!allPlayersReady || playerArray.length < 2 || !selectedPack || isGameStarting) && 
          styles.startButtonDisabled
        ]}
        onPress={handleStartGame}
        disabled={!allPlayersReady || playerArray.length < 2 || !selectedPack || isGameStarting}
        activeOpacity={0.7}
      >
        <LinearGradient
          colors={['#FFD700', '#FFA500']}
          style={styles.startButtonGradient}
        >
          <Text style={styles.startButtonText}>
            {!selectedPack ? 'SELECT PACK FIRST' : 
             (isGameStarting ? 'STARTING GAME...' : 
              (isChallengeMode ? 'START BATTLE!' : 'START THE SHOW!'))}
          </Text>
        </LinearGradient>
      </TouchableOpacity>
    </LinearGradient>
  );

  // Show removal message if player was removed by host
  if (removedByHost) {
    return (
      <View style={styles.removedContainer}>
        <MaterialCommunityIcons name="account-remove" size={80} color="#FF5555" />
        <Text style={styles.removedTitle}>You've Been Removed</Text>
        <Text style={styles.removedMessage}>The host has removed you from this game.</Text>
        <TouchableOpacity
          style={styles.removedButton}
          onPress={() => navigation.navigate('Home')}
          activeOpacity={0.7}
        >
          <Text style={styles.removedButtonText}>Return to Home</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ImageBackground
        source={require('../../assets/LobbyScreen.png')}
        style={styles.backgroundImage}
        resizeMode="cover"
      >
        <View style={[styles.studioLights, { opacity: staticLightsAnim }]} pointerEvents="none">
          <LinearGradient
            colors={['#FFD700', 'transparent', '#4CAF50']}
            start={{x: 0, y: 0}}
            end={{x: 1, y: 1}}
            style={styles.studioLightsGradient}
          />
        </View>

        <LinearGradient
          colors={['rgba(0,0,0,0.8)', 'rgba(0,0,0,0.4)']}
          style={styles.header}
        >
          <TouchableOpacity 
            style={styles.leaveButton} 
            onPress={handleLeave}
            activeOpacity={0.7}
          >
            <AntDesign name="arrowleft" size={24} color="#FFD700" />
          </TouchableOpacity>
          
          <View style={styles.titleContainer}>
            <Text style={styles.title}>Game Lobby</Text>
          </View>
          
          {/* 🚀 FIXED: Conditionally render room code (hide for challenges) */}
          {!isChallengeMode && (
            <TouchableOpacity
              style={styles.roomCodeContainer}
              onPressIn={handleRoomCodePressIn}
              onPressOut={handleRoomCodePressOut}
              activeOpacity={0.8}
              delayLongPress={5000}
            >
              <Text style={styles.roomCodeLabel}>ROOM:</Text>
              <Text style={styles.roomCodeValue}>{firebase.currentRoom}</Text>
              {/* Visual indicator during press */}
              {pressStartTime && (
                <View style={styles.pressIndicator}>
                  <MaterialCommunityIcons name="timer-sand" size={12} color="#FFD700" />
                </View>
              )}
            </TouchableOpacity>
          )}

          {/* Add spacer for challenge mode to maintain header balance */}
          {isChallengeMode && <View style={styles.headerSpacer} />}
        </LinearGradient>

        {/* 5. ADD: Challenge header to render (after the main header, before players container) */}
        {renderChallengeHeader()}

        {/* Players Section */}
        <View style={styles.playersContainer}>
          <View style={styles.playersHeader}>
            <LinearGradient
              colors={['#FFD700', '#FFC107']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.playerHeaderGradient}
            >
              <Text style={styles.playersTitle}>
                {isChallengeMode ? 'Battle Fighters' : 'Contestants'}
              </Text>
              {/* 🚀 FIXED: Conditionally render player count badge (hide for challenges) */}
              {!isChallengeMode && (
                <View style={styles.playerCountBadge}>
                  <Text style={styles.playerCountText}>{playerArray.length}/{maxPlayersForMode}</Text>
                </View>
              )}
            </LinearGradient>
          </View>

          {/* Player list with proper scrolling */}
          <FlatList
            data={playerArray}
            keyExtractor={(item) => item.id}
            renderItem={renderPlayerItem}
            style={styles.playerList}
            contentContainerStyle={styles.playerListContent}
            showsVerticalScrollIndicator={false}
            scrollEnabled={playerArray.length > 4} // Only scroll if more than 4 players
            maxToRenderPerBatch={8}
            windowSize={8}
            getItemLayout={(data, index) => ({
              length: 60, // Fixed height per item
              offset: 60 * index,
              index,
            })}
          />
        </View>

        {currentUserIsHost ? renderHostControls() : renderNonHostGameSettings()}

        {/* Updated loading overlay with GameshowCountdown */}
        {isGameStarting && (
          <>
            {(countdown !== null && countdown >= 0) ? (
              // New flashy gameshow countdown (shows for countdown 5,4,3,2,1,0)
              <GameshowCountdown
                visible={true}
                countdown={countdown}
                onComplete={() => {
                  console.log('🎮 Gameshow countdown animation completed - navigating to game!');
                  navigateToGame();
                }}
              />
            ) : (
              // Loading state before countdown starts (only when countdown is null)
              <View style={[styles.loadingOverlay, { zIndex: 1000 }]} pointerEvents="auto">
                <LinearGradient
                  colors={['rgba(0, 0, 0, 0.95)', 'rgba(26, 35, 126, 0.95)']}
                  style={styles.loadingContainer}
                >
                  <Animated.View style={{ transform: [{ rotate: spin }] }}>
                    <MaterialCommunityIcons name="gamepad-variant" size={50} color="#FFD700" />
                  </Animated.View>
                  <Text style={styles.loadingTitle}>Get Ready!</Text>
                  <ActivityIndicator size="large" color="#FFD700" style={{ marginVertical: 15 }} />
                  <Text style={styles.loadingText}>The show is about to begin...</Text>
                </LinearGradient>
              </View>
            )}
          </>
        )}
      </ImageBackground>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backgroundImage: {
    flex: 1,
    resizeMode: 'cover',
  },
  studioLights: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
  },
  studioLightsGradient: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 15,
    zIndex: 2,
  },
  leaveButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFD700',
    textShadowColor: '#000',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
  },
  roomCodeContainer: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#FFD700',
    position: 'relative',
  },
  roomCodeLabel: {
    fontSize: 10,
    color: '#FFD700',
    fontWeight: 'bold',
  },
  roomCodeValue: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  pressIndicator: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: 'rgba(255, 215, 0, 0.8)',
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 🚀 NEW: Header spacer for challenge mode
  headerSpacer: {
    width: 80, // Same approximate width as room code container
  },
  
  // Challenge mode styles
  challengeHeader: {
    marginHorizontal: 15,
    marginTop: 5,
    marginBottom: 10,
    borderRadius: 15,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#FF6B35',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  challengeHeaderGradient: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 15,
    gap: 10,
  },
  challengeHeaderText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  
  // Players container with MORE height for full lobby display
  playersContainer: {
    flex: 1,
    marginHorizontal: 15,
    marginTop: 10,
    zIndex: 2,
    maxHeight: height * 0.55, // Increased from 40% to 55% since controls are more compact
  },
  playersHeader: {
    marginBottom: 10,
  },
  playerHeaderGradient: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  playersTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
  },
  playerCountBadge: {
    backgroundColor: 'rgba(0,0,0,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 15,
  },
  playerCountText: {
    color: '#000',
    fontWeight: 'bold',
    fontSize: 14,
  },
  // Player list with proper scrolling
  playerList: {
    flex: 1,
  },
  playerListContent: {
    paddingBottom: 10,
  },
  // Compact player item styling
  playerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    borderRadius: 15,
    padding: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    minHeight: 60,
    maxHeight: 60, // Fixed height for consistent layout
  },
  hostBadge: {
    position: 'absolute',
    top: -5,
    left: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    zIndex: 1,
  },
  hostBadgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  playerNameAndPlatform: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 10,
  },
  playerName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
    flex: 1,
    marginRight: 8,
  },
  playerReady: {
    fontStyle: 'italic',
  },
  disconnectedPlayer: {
    opacity: 0.6,
    textDecorationLine: 'line-through',
  },
  platformIcon: {
    marginLeft: 4,
  },
  playerControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  editButton: {
    padding: 6,
    marginRight: 8,
  },
  removeButton: {
    padding: 6,
    marginRight: 8,
  },
  readyIcon: {
    marginLeft: 4,
  },
  editNameContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  editNameInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    color: '#000',
    marginRight: 10,
  },
  saveNameButton: {
    padding: 8,
    borderRadius: 20,
  },
  // Bottom container styles
  bottomContainer: {
    marginHorizontal: 15,
    marginBottom: Platform.OS === 'ios' ? 25 : 15,
    borderRadius: 20,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    zIndex: 2,
  },
  // Ultra-compact styles for maximum player list space
  compactPackButton: {
    marginHorizontal: 12,
    marginTop: 8,
    marginBottom: 4,
    backgroundColor: 'rgba(26, 35, 126, 0.6)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.3)',
  },
  compactPackContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
  },
  compactPackInfo: {
    flex: 1,
    marginLeft: 8,
  },
  compactPackLabel: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: 'bold',
  },
  compactPackValue: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
    marginTop: 1,
  },
  
  // Ultra-compact row for Mode + Questions
  ultraCompactRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 4,
    gap: 8,
  },
  
  // Mode button (cycles through available modes)
  ultraCompactModeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(26, 35, 126, 0.6)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.3)',
    paddingVertical: 8,
    paddingHorizontal: 8,
    gap: 6,
  },
  ultraCompactModeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  
  // Questions container
  ultraCompactQuestionsContainer: {
    flex: 1,
    alignItems: 'center',
  },
  ultraCompactLabel: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  ultraCompactControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ultraCompactControlButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ultraCompactValue: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
    minWidth: 20,
    textAlign: 'center',
  },
  
  // Timer section
  ultraCompactTimerSection: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    alignItems: 'center',
  },
  ultraCompactTimerControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
    width: '100%',
  },
  ultraCompactTimerButton: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    minWidth: 55,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  ultraCompactTimerButtonSelected: {
    backgroundColor: '#FFD700',
    borderColor: '#FFA500',
  },
  ultraCompactTimerText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  ultraCompactTimerTextSelected: {
    color: '#000',
  },
  // Non-host compact styles
  nonHostGameInfo: {
    padding: 12,
  },
  nonHostHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  nonHostTitle: {
    color: '#FFD700',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  nonHostContent: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    padding: 12,
  },
  nonHostRow: {
    flexDirection: 'row',
    marginBottom: 8,
    gap: 16,
  },
  nonHostItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nonHostLabel: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: 'bold',
  },
  nonHostValue: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    flex: 1,
  },
  nonHostWaitingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 12,
    margin: 12,
  },
  nonHostWaitingText: {
    color: '#FFD700',
    fontSize: 14,
    fontWeight: 'bold',
    fontStyle: 'italic',
  },
  nonHostReadyButton: {
    margin: 12,
    borderRadius: 20,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  nonHostReadyGradient: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  nonHostReadyText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  startButton: {
    margin: 15,
    borderRadius: 25,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  startButtonDisabled: {
    opacity: 0.5,
  },
  startButtonGradient: {
    paddingVertical: 15,
    alignItems: 'center',
  },
  startButtonText: {
    color: '#000',
    fontSize: 18,
    fontWeight: 'bold',
    textShadowColor: 'rgba(255,255,255,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  // Loading overlay styles
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.9)',
    zIndex: 1000,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    borderRadius: 20,
    width: width * 0.9,
    minHeight: height * 0.4,
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  loadingTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFD700',
    marginBottom: 10,
    textAlign: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  // Removed player screen
  removedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    padding: 20,
  },
  removedTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FF5555',
    marginTop: 20,
    marginBottom: 10,
    textAlign: 'center',
  },
  removedMessage: {
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 30,
  },
  removedButton: {
    backgroundColor: '#4682B4',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 25,
  },
  removedButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default LobbyScreen;