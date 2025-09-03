import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ImageBackground,
  SafeAreaView,
  Dimensions,
  Platform,
  Animated,
  Alert,
  BackHandler
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import * as Animatable from 'react-native-animatable';
import { useFocusEffect } from '@react-navigation/native';
import { Audio } from 'expo-av';

// ENHANCED AUDIO SYSTEM: Import useSettings hook
import { useSettings } from '../Context/Settings';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Fixed particle count to avoid hooks order issues
const PARTICLE_COUNT = 8;

// Floating particles background component
const FloatingParticles = () => {
  // Create refs at top level to follow Rules of Hooks
  const particleRefs = Array(PARTICLE_COUNT).fill(0).map(() => ({
    translateY: useRef(new Animated.Value(SCREEN_HEIGHT)).current,
    translateX: useRef(new Animated.Value(Math.random() * SCREEN_WIDTH)).current,
    scale: useRef(new Animated.Value(0)).current,
    rotate: useRef(new Animated.Value(0)).current,
    opacity: useRef(new Animated.Value(0)).current,
  }));

  const particles = particleRefs;

  useEffect(() => {
    particles.forEach((particle, index) => {
      const duration = 12000 + Math.random() * 4000;
      const delay = index * 800;
      
      const animateParticle = () => {
        Animated.sequence([
          Animated.delay(delay),
          Animated.parallel([
            Animated.timing(particle.translateY, {
              toValue: -100,
              duration: duration,
              useNativeDriver: true,
            }),
            Animated.timing(particle.scale, {
              toValue: 0.3 + Math.random() * 0.3,
              duration: 1000,
              useNativeDriver: true,
            }),
            Animated.timing(particle.opacity, {
              toValue: 0.2 + Math.random() * 0.3,
              duration: 1000,
              useNativeDriver: true,
            }),
            Animated.loop(
              Animated.timing(particle.rotate, {
                toValue: 1,
                duration: 4000,
                useNativeDriver: true,
              })
            ),
          ]),
        ]).start(() => {
          particle.translateY.setValue(SCREEN_HEIGHT);
          particle.translateX.setValue(Math.random() * SCREEN_WIDTH);
          particle.scale.setValue(0);
          particle.opacity.setValue(0);
          animateParticle();
        });
      };
      
      animateParticle();
    });
  }, []);

  return (
    <View style={styles.particlesContainer}>
      {particles.map((particle, index) => (
        <Animated.View
          key={index}
          style={[
            styles.particle,
            {
              transform: [
                { translateX: particle.translateX },
                { translateY: particle.translateY },
                { scale: particle.scale },
                {
                  rotate: particle.rotate.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg'],
                  }),
                },
              ],
              opacity: particle.opacity,
            },
          ]}
        >
          <Ionicons 
            name={index % 3 === 0 ? "star" : index % 3 === 1 ? "diamond" : "flash"} 
            size={8} 
            color="#FFD700" 
          />
        </Animated.View>
      ))}
    </View>
  );
};

// Premium animated background glow
const BackgroundGlow = () => {
  const glowAnim = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 4000,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0,
          duration: 4000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  return (
    <Animated.View
      style={[
        styles.backgroundGlow,
        {
          opacity: glowAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [0.05, 0.15],
          }),
        },
      ]}
    />
  );
};

const GameConfirmationScreen = ({ navigation, route }) => {
  const { 
    selectedPack = "Trivia Pack", 
    players = [],
    gameMode = "TriviaDare", // Default to TriviaDare to match original
    packId = null,
    navigationConfig = null,
    backgroundMusic = null // This comes from TriviaPackSelection
  } = route.params || {};

  // ENHANCED AUDIO SYSTEM: Get audio controls
  const { getEffectiveVolume, isAudioEnabled, audioVolume, isGloballyMuted } = useSettings();
  const screenId = 'gameConfirmation';

  const [questionsPerPlayer, setQuestionsPerPlayer] = useState(3);
  const [timerSetting, setTimerSetting] = useState('Standard');
  const [selectedPlayerIndex, setSelectedPlayerIndex] = useState(null);
  
  // ENHANCED AUDIO SYSTEM: Background music state
  const [confirmationMusic, setConfirmationMusic] = useState(null);
  const backgroundMusicRef = useRef(null);
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const packTitleAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // ENHANCED AUDIO SYSTEM: Handle inherited background music and load confirmation music
  useEffect(() => {
    let isMounted = true;
    
    const handleBackgroundMusic = async () => {
      try {
        // First, stop any inherited background music from TriviaPackSelection
        if (backgroundMusic) {
          console.log('🎵 Stopping inherited background music from TriviaPackSelection');
          try {
            await backgroundMusic.stopAsync();
            await backgroundMusic.unloadAsync();
          } catch (error) {
            console.log('🎵 Background music already stopped/unloaded');
          }
        }

        // Check if audio is enabled for this screen
        if (!isAudioEnabled || !isAudioEnabled(screenId)) {
          console.log('🔇 Audio disabled for game confirmation screen');
          return;
        }

        // Get effective volume
        const effectiveVolume = getEffectiveVolume ? getEffectiveVolume(screenId) : 0.6;

        if (effectiveVolume === 0) {
          console.log('🔇 Volume is 0, not loading confirmation music');
          return;
        }

        // Load game confirmation music (same as TriviaPackSelection for consistency)
        const sound = new Audio.Sound();
        await sound.loadAsync(require('../assets/Sounds/TriviaPackSelectionScreenBackground.mp3'));
        
        await sound.setVolumeAsync(effectiveVolume);
        await sound.setIsLoopingAsync(true);
        
        if (isMounted) {
          backgroundMusicRef.current = sound;
          setConfirmationMusic(sound);
          console.log('🎵 Playing game confirmation music with volume:', effectiveVolume);
          await sound.playAsync();
        }
      } catch (error) {
        console.error('Error handling background music:', error);
      }
    };
    
    handleBackgroundMusic();
    
    return () => {
      isMounted = false;
      if (backgroundMusicRef.current) {
        backgroundMusicRef.current.stopAsync().catch(() => {});
        backgroundMusicRef.current.unloadAsync().catch(() => {});
        backgroundMusicRef.current = null;
      }
    };
  }, [backgroundMusic]);

  // ENHANCED AUDIO SYSTEM: Handle real-time volume and mute changes
  useEffect(() => {
    const handleAudioChange = async () => {
      if (backgroundMusicRef.current && getEffectiveVolume) {
        try {
          const volume = getEffectiveVolume(screenId);
          
          if (volume === 0) {
            // Pause the music when volume is 0 or globally muted
            await backgroundMusicRef.current.pauseAsync();
            console.log('🔇 Game confirmation music paused due to mute/volume 0');
          } else {
            // Set new volume and resume if paused
            await backgroundMusicRef.current.setVolumeAsync(volume);
            const status = await backgroundMusicRef.current.getStatusAsync();
            if (status.isLoaded && !status.isPlaying) {
              await backgroundMusicRef.current.playAsync();
              console.log('🎵 Game confirmation music resumed with volume:', volume);
            }
          }
        } catch (error) {
          console.error('Error handling confirmation music volume change:', error);
        }
      }
    };
    
    handleAudioChange();
  }, [isGloballyMuted, audioVolume, getEffectiveVolume]);

  // ENHANCED AUDIO SYSTEM: Function to stop background music before navigation
  const stopConfirmationMusic = async () => {
    if (backgroundMusicRef.current) {
      try {
        console.log('🎵 Stopping game confirmation music before navigation');
        const status = await backgroundMusicRef.current.getStatusAsync().catch(() => ({ isLoaded: false }));
        if (status.isLoaded) {
          await backgroundMusicRef.current.stopAsync();
          await backgroundMusicRef.current.unloadAsync();
          backgroundMusicRef.current = null;
          setConfirmationMusic(null);
        }
      } catch (error) {
        console.error('Error stopping confirmation music:', error);
      }
    }
  };

  useEffect(() => {
    // Main entrance animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();

    // Pack title glow animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(packTitleAnim, {
          toValue: 1,
          duration: 3000,
          useNativeDriver: true,
        }),
        Animated.timing(packTitleAnim, {
          toValue: 0,
          duration: 3000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Pulse animation for start button
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.03,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  // Handle Android back button
  useFocusEffect(
    React.useCallback(() => {
      if (Platform.OS === 'android') {
        const onBackPress = () => {
          handleBackPress();
          return true;
        };

        BackHandler.addEventListener('hardwareBackPress', onBackPress);
        return () => BackHandler.removeEventListener('hardwareBackPress', onBackPress);
      }
    }, [])
  );

  // Dynamic grid calculation based on player count
  const getGridConfig = () => {
    const playerCount = players.length;
    
    if (playerCount <= 2) return { cols: 1, cardHeight: 50, fontSize: 16, spacing: 8 };
    if (playerCount <= 4) return { cols: 2, cardHeight: 45, fontSize: 15, spacing: 6 };
    if (playerCount <= 6) return { cols: 2, cardHeight: 42, fontSize: 14, spacing: 5 };
    if (playerCount <= 9) return { cols: 3, cardHeight: 38, fontSize: 13, spacing: 4 };
    return { cols: 3, cardHeight: 35, fontSize: 12, spacing: 3 };
  };

  const gridConfig = getGridConfig();

  // Get game mode details
  const getGameModeInfo = () => {
    const isTriviaOnly = gameMode === 'triviaOnly' || gameMode === 'trivia';
    
    if (isTriviaOnly) {
      return {
        name: 'TRIVIA ONLY',
        description: 'Pure trivia questions - no dares!',
        icon: 'help-circle',
        color: '#4CAF50'
      };
    }
    
    return {
      name: 'TRIVIA DARE',
      description: 'Questions + exciting dares!',
      icon: 'flash',
      color: '#FF6B6B'
    };
  };

  const gameModeInfo = getGameModeInfo();

  // Debug logging to check gameMode
  useEffect(() => {
    console.log('GameConfirmationScreen - gameMode:', gameMode);
    console.log('GameConfirmationScreen - gameModeInfo:', gameModeInfo);
  }, [gameMode, gameModeInfo]);

  // Get pack description based on pack name
  const getPackDescription = (packName) => {
    const descriptions = {
      'Entertainment': 'Movies, TV shows, celebrities, and pop culture',
      'Science': 'Biology, chemistry, physics, and discoveries',
      'History': 'World events, civilizations, and historical figures',
      'Sports': 'Athletes, teams, records, and sporting events',
      'Art & Literature': 'Books, paintings, artists, and literary works',
      'Geography': 'Countries, capitals, landmarks, and world facts',
      'Music': 'Artists, songs, albums, and musical history',
      'Technology': 'Innovation, gadgets, computing, and digital world',
      'Harry Potter Movies': 'The magical world of Harry Potter films',
      'Marvel Cinematic Universe': 'Superheroes, villains, and MCU adventures',
      'Star Wars': 'A galaxy far, far away...',
      'Disney Animated Movies': 'Classic and modern Disney animation',
      'The Lord of the Rings': 'Middle-earth adventures and lore',
      'Pixar Movies': 'Animated storytelling at its finest',
      'Friends Sitcom': 'Could this BE any more fun?',
      'Video Games': 'Gaming culture, characters, and adventures',
      'How I Met Your Mother': 'Legendary sitcom moments',
      'The Office': 'That\'s what she said! Office humor',
      'Theme Parks': 'Rides, attractions, and magical experiences'
    };
    
    return descriptions[packName] || 'Questions and fun challenges await!';
  };

  // Compact timer options
  const timerOptions = [
    { 
      name: 'Lightning', 
      time: '15s', 
      value: 'Quick',
      icon: 'flash',
      color: ['#FF6B6B', '#FF8E8E']
    },
    { 
      name: 'Standard', 
      time: '30s', 
      value: 'Standard',
      icon: 'time',
      color: ['#4ECDC4', '#44A08D']
    },
    { 
      name: 'Chill', 
      time: '45s', 
      value: 'Relaxed',
      icon: 'leaf',
      color: ['#A8E6CF', '#7FCDCD']
    },
  ];

  // 🚀 FIXED: Enhanced handleStartGame with timer conversion and proper parameter passing
  const handleStartGame = async () => {
    if (players.length === 0) {
      Alert.alert('No Players', 'Please add players before starting the game.');
      return;
    }

    try {
      // ENHANCED AUDIO SYSTEM: Stop confirmation music before navigating
      await stopConfirmationMusic();

      // 🚀 NEW: Convert timer setting to seconds
      const getTimerSeconds = (timerSetting) => {
        switch (timerSetting) {
          case 'Quick': return 15;
          case 'Standard': return 30;
          case 'Relaxed': return 45;
          default: return 30; // fallback to Standard
        }
      };

      const timeLimit = getTimerSeconds(timerSetting);

      // Check if TriviaONLY mode
      const isTriviaOnly = gameMode === 'TriviaONLY' || gameMode === 'triviaOnly' || gameMode === 'trivia';

      // 🚀 FIXED: Match original screen's navigation logic with timer included
      const gameParams = {
        selectedPack,
        gameMode,
        numberOfQuestions: questionsPerPlayer,
        timeLimit, // 🚀 NEW: Pass the timer limit in seconds
        currentQuestionIndex: 0,
        players: players.filter(player => player && player.trim() !== ''), // 🚀 FIXED: Pass players directly
        trackingData: {
          gameMode: gameMode,
          packName: selectedPack,
          players: players.filter(player => player && player.trim() !== '')
        }
      };

      console.log('🎮 Navigating to QuestionScreen with timer:', timeLimit, 'seconds');
      console.log('🎮 Timer setting:', timerSetting, '→', timeLimit, 'seconds');
      console.log('🎮 Full game params:', gameParams);
      
      // Navigate to QuestionScreen like the original does
      navigation.navigate('QuestionScreen', gameParams);
    } catch (error) {
      console.error('Error starting game:', error);
      
      // 🚀 FIXED: Fallback navigation even if music stopping fails
      const getTimerSeconds = (timerSetting) => {
        switch (timerSetting) {
          case 'Quick': return 15;
          case 'Standard': return 30;
          case 'Relaxed': return 45;
          default: return 30; // fallback to Standard
        }
      };
      
      const timeLimit = getTimerSeconds(timerSetting);
      const gameParams = {
        selectedPack,
        gameMode,
        numberOfQuestions: questionsPerPlayer,
        timeLimit, // Include timer in fallback too
        currentQuestionIndex: 0,
        players: players.filter(player => player && player.trim() !== ''),
        trackingData: {
          gameMode: gameMode,
          packName: selectedPack,
          players: players.filter(player => player && player.trim() !== '')
        }
      };
      navigation.navigate('QuestionScreen', gameParams);
    }
  };

  // ENHANCED AUDIO SYSTEM: Enhanced handleBackPress with music cleanup
  const handleBackPress = async () => {
    console.log('Back button pressed');
    
    try {
      // ENHANCED AUDIO SYSTEM: Stop confirmation music before navigating back
      await stopConfirmationMusic();
      
      console.log('🎵 Navigating back to TriviaPackSelection after stopping confirmation music');
      // Original behavior for single player
      navigation.reset({
        index: 0,
        routes: [{ 
          name: 'TriviaPackSelection',
          params: { restartMusic: true }
        }],
      });
    } catch (error) {
      console.error('Error handling back press:', error);
      // Fallback navigation even if music stopping fails
      navigation.reset({
        index: 0,
        routes: [{ 
          name: 'TriviaPackSelection',
          params: { restartMusic: true }
        }],
      });
    }
  };

  // Test if function is defined
  useEffect(() => {
    console.log('🔧 handleBackPress function defined:', typeof handleBackPress);
  }, []);

  const handlePlayerPress = (index) => {
    setSelectedPlayerIndex(index);
    setTimeout(() => setSelectedPlayerIndex(null), 400);
  };

  const renderPlayerCard = (player, index) => {
    const isSelected = selectedPlayerIndex === index;
    const animationDelay = index * 80;
    const isFirstPlace = index === 0;

    const getPlayerColors = () => {
      if (isFirstPlace) return ['#FFD700', '#FFA500'];
      if (index === 1) return ['#C0C0C0', '#A8A8A8'];
      if (index === 2) return ['#CD7F32', '#B8860B'];
      
      const colorSets = [
        ['#667eea', '#764ba2'],
        ['#f093fb', '#f5576c'],
        ['#4facfe', '#00f2fe'],
        ['#43e97b', '#38f9d7'],
        ['#fa709a', '#fee140'],
        ['#a8edea', '#fed6e3'],
      ];
      
      return colorSets[index % colorSets.length];
    };

    const colors = getPlayerColors();

    return (
      <Animatable.View
        key={`player-${index}`}
        animation="fadeInUp"
        delay={animationDelay}
        duration={600}
        style={[
          styles.playerCard,
          {
            width: `${(100 / gridConfig.cols) - 1.5}%`,
            height: gridConfig.cardHeight,
            marginBottom: gridConfig.spacing,
          }
        ]}
      >
        <TouchableOpacity
          onPress={() => handlePlayerPress(index)}
          activeOpacity={0.9}
          style={styles.playerCardTouchable}
        >
          <Animatable.View
            animation={isSelected ? "pulse" : undefined}
            duration={200}
            style={styles.playerCardAnimatable}
          >
            <LinearGradient
              colors={colors}
              style={styles.playerCardGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.playerCardContent}>
                <View style={styles.playerInfo}>
                  <Text style={styles.playerLabel}>
                    {isFirstPlace ? '👑' : ''} P{index + 1}
                  </Text>
                  <Text 
                    style={[
                      styles.playerName,
                      { fontSize: gridConfig.fontSize }
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {player}
                  </Text>
                </View>
                
                <View style={styles.rankIndicator}>
                  <Text style={styles.rankText}>#{index + 1}</Text>
                </View>
              </View>
            </LinearGradient>
          </Animatable.View>
        </TouchableOpacity>
      </Animatable.View>
    );
  };

  const renderTimerOption = (option, index) => {
    const isSelected = timerSetting === option.value;
    
    return (
      <TouchableOpacity
        key={option.value}
        style={[
          styles.timerOptionHorizontal,
          isSelected && styles.timerOptionSelected
        ]}
        onPress={() => setTimerSetting(option.value)}
        activeOpacity={0.8}
      >
        <Animatable.View
          animation={isSelected ? "pulse" : "fadeIn"}
          duration={400}
          style={styles.timerOptionContent}
        >
          <LinearGradient
            colors={isSelected ? option.color : ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.1)']}
            style={styles.timerOptionGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <Ionicons 
              name={option.icon} 
              size={20} 
              color={isSelected ? "#FFFFFF" : "#FFD700"} 
            />
            <Text style={[
              styles.timerNameHorizontal,
              isSelected && styles.timerNameSelected
            ]}>
              {option.name}
            </Text>
            <Text style={[
              styles.timerTimeHorizontal,
              isSelected && styles.timerTimeSelected
            ]}>
              {option.time}
            </Text>
            
            {isSelected && (
              <View style={styles.checkmarkSmall}>
                <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
              </View>
            )}
          </LinearGradient>
        </Animatable.View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ImageBackground 
        source={require('../assets/questionscreen.jpg')} 
        style={styles.background}
        resizeMode="cover"
      >
        <View style={styles.overlay} />
        <BackgroundGlow />
        <FloatingParticles />
        
        <Animated.View 
          style={[
            styles.container,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }]
            }
          ]}
        >
          {/* Compact Header with Back Button */}
          <View style={styles.header}>
            <TouchableOpacity 
                style={styles.backButton}
                onPress={handleBackPress}
                hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
              >
                <Ionicons name="arrow-back" size={30} color="#FFD700" />
              </TouchableOpacity>
          </View>

          {/* Premium Pack Display */}
          <Animatable.View 
            animation="fadeInDown" 
            delay={150}
            style={styles.packSection}
          >
            <Animated.View
              style={[
                styles.packTitleContainer,
                {
                  shadowOpacity: packTitleAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.2, 0.6],
                  }),
                },
              ]}
            >
              <Text style={styles.packTitle} numberOfLines={1}>
                {selectedPack}
              </Text>
            </Animated.View>
            
            <Text style={styles.packSubtitle} numberOfLines={2}>
              {getPackDescription(selectedPack)}
            </Text>
          </Animatable.View>

          {/* Compact Questions Per Player */}
          <Animatable.View 
            animation="fadeInLeft" 
            delay={250}
            style={styles.sectionCompact}
          >
            <View style={styles.sectionHeaderCompact}>
              <Ionicons name="help-circle-outline" size={18} color="#FFD700" />
              <Text style={styles.sectionTitleCompact}>QUESTIONS PER PLAYER</Text>
            </View>
            
            <View style={styles.sliderContainerCompact}>
              <Slider
                style={styles.sliderCompact}
                minimumValue={3}
                maximumValue={10}
                step={1}
                value={questionsPerPlayer}
                onValueChange={setQuestionsPerPlayer}
                minimumTrackTintColor="#FFD700"
                maximumTrackTintColor="rgba(255, 255, 255, 0.3)"
                thumbStyle={styles.sliderThumbCompact}
              />
              <View style={styles.sliderValueCompact}>
                <Text style={styles.sliderValueTextCompact}>{questionsPerPlayer}</Text>
              </View>
            </View>
          </Animatable.View>

          {/* Horizontal Timer Setting */}
          <Animatable.View 
            animation="fadeInRight" 
            delay={350}
            style={[styles.sectionCompact, styles.timerSectionReduced]}
          >
            <View style={styles.sectionHeaderCompact}>
              <Ionicons name="timer-outline" size={18} color="#FFD700" />
              <Text style={styles.sectionTitleCompact}>TIMER SETTING</Text>
            </View>
            
            <View style={styles.timerOptionsHorizontal}>
              {timerOptions.map(renderTimerOption)}
            </View>
          </Animatable.View>

          {/* Compact Players */}
          <Animatable.View 
            animation="fadeInUp" 
            delay={450}
            style={styles.sectionCompact}
          >
            <View style={styles.sectionHeaderCompact}>
              <Ionicons name="people-outline" size={18} color="#FFD700" />
              <Text style={styles.sectionTitleCompact}>
                PLAYERS ({players.length})
              </Text>
            </View>
            
            <View style={styles.playersContainerCompact}>
              <View style={styles.playersGrid}>
                {players.map(renderPlayerCard)}
              </View>
            </View>
          </Animatable.View>

          {/* Premium Start Game Button */}
          <Animatable.View 
            animation="fadeInUp" 
            delay={550}
            style={styles.startButtonContainer}
          >
            <Animated.View
              style={[
                styles.startButtonWrapper,
                {
                  transform: [{ scale: pulseAnim }],
                },
              ]}
            >
              <TouchableOpacity
                style={styles.startButton}
                onPress={handleStartGame}
                activeOpacity={0.9}
              >
                <LinearGradient
                  colors={['#4CAF50', '#45A049', '#3D8B40']}
                  style={styles.startButtonGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <View style={styles.startButtonContent}>
                    <Ionicons name="play" size={24} color="#FFFFFF" />
                    <Text style={styles.startButtonText}>START GAME</Text>
                    <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
                  </View>
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>
          </Animatable.View>
        </Animated.View>
      </ImageBackground>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#000',
  },
  background: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
  },
  backgroundGlow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#FFD700',
  },
  particlesContainer: {
    ...StyleSheet.absoluteFillObject,
    pointerEvents: 'none',
  },
  particle: {
    position: 'absolute',
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    justifyContent: 'space-between',
  },
  
  // Compact Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 5 : 50,
    paddingBottom: 5,
  },
  backButton: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 215, 0, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.3)',
  },

  // Compact Pack Display - Reduced margin
  packSection: {
    alignItems: 'center',
    marginBottom: 8, // Reduced from 15
    paddingHorizontal: 10,
  },
  packTitleContainer: {
    marginBottom: 6,
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 15,
    elevation: 6,
  },
  packTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    letterSpacing: 0.8,
    textShadowColor: 'rgba(255, 215, 0, 0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  packSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 8,
    fontStyle: 'italic',
  },
  modeIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  modeText: {
    fontSize: 11,
    fontWeight: 'bold',
    marginLeft: 5,
    letterSpacing: 0.3,
  },

  // Compact Section Styles - Reduced margins
  sectionCompact: {
    marginBottom: 10, // Reduced from 15
  },
  timerSectionReduced: {
    marginBottom: 5, // Exactly 5px spacing between timer and players
  },
  sectionHeaderCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionTitleCompact: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginLeft: 8,
    letterSpacing: 0.5,
  },

  // Compact Slider
  sliderContainerCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.05)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.2)',
  },
  sliderCompact: {
    flex: 1,
    height: 30,
  },
  sliderThumbCompact: {
    backgroundColor: '#FFD700',
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  sliderValueCompact: {
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    borderRadius: 15,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginLeft: 15,
    minWidth: 35,
    alignItems: 'center',
  },
  sliderValueTextCompact: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFD700',
  },

  // Horizontal Timer Options
  timerOptionsHorizontal: {
    flexDirection: 'row',
    gap: 8,
  },
  timerOptionHorizontal: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  timerOptionSelected: {
    borderColor: 'rgba(255, 255, 255, 0.3)',
    elevation: 4,
  },
  timerOptionContent: {
    overflow: 'hidden',
  },
  timerOptionGradient: {
    padding: 12,
    alignItems: 'center',
    minHeight: 75,
    justifyContent: 'center',
  },
  timerNameHorizontal: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 4,
    textAlign: 'center',
  },
  timerNameSelected: {
    color: '#FFFFFF',
  },
  timerTimeHorizontal: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 2,
    textAlign: 'center',
  },
  timerTimeSelected: {
    color: 'rgba(255, 255, 255, 0.9)',
  },
  checkmarkSmall: {
    position: 'absolute',
    top: 4,
    right: 4,
  },

  // Compact Players
  playersContainerCompact: {
    backgroundColor: 'rgba(255, 215, 0, 0.05)',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.2)',
    padding: 12,
  },
  playersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  playerCard: {
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
  },
  playerCardTouchable: {
    flex: 1,
  },
  playerCardAnimatable: {
    flex: 1,
  },
  playerCardGradient: {
    flex: 1,
  },
  playerCardContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  playerInfo: {
    flex: 1,
  },
  playerLabel: {
    fontSize: 8,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 2,
    letterSpacing: 0.5,
  },
  playerName: {
    fontWeight: 'bold',
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  rankIndicator: {
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  rankText: {
    fontSize: 8,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },

  // Compact Start Button - Added Android-specific padding
  startButtonContainer: {
    paddingBottom: Platform.OS === 'ios' ? 15 : 50, // Changed from 10 to 30 for Android (added 20px)
    paddingTop: 10,
  },
  startButtonWrapper: {
    borderRadius: 25,
    elevation: 8,
    shadowColor: '#4CAF50',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  startButton: {
    borderRadius: 25,
    overflow: 'hidden',
  },
  startButtonGradient: {
    paddingVertical: 15,
    paddingHorizontal: 20,
  },
  startButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  startButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginHorizontal: 12,
    letterSpacing: 1,
  },
});

export default GameConfirmationScreen;