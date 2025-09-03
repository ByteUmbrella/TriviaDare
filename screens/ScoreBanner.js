import React, { useState, useEffect, memo, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Animated, 
  Easing,
  Platform,
  Vibration 
} from 'react-native';

const AnimatedScore = memo(({ score, isLeader }) => {
  const animatedValue = React.useRef(new Animated.Value(1)).current;
  const displayScore = score || 0;
  const [prevScore, setPrevScore] = useState(displayScore);

  useEffect(() => {
    if (displayScore !== prevScore) {
      const frictionValue = Platform.OS === 'android' ? 4 : 3;
      const toValue = Platform.OS === 'android' ? 1.15 : 1.2;
      
      Animated.sequence([
        Animated.spring(animatedValue, {
          toValue: toValue,
          useNativeDriver: true,
          friction: frictionValue,
          tension: Platform.OS === 'android' ? 40 : 50,
        }),
        Animated.spring(animatedValue, {
          toValue: 1,
          useNativeDriver: true,
          friction: frictionValue,
          tension: Platform.OS === 'android' ? 40 : 50,
        }),
      ]).start();
      setPrevScore(displayScore);
    }
    
    return () => {
      animatedValue.stopAnimation();
    };
  }, [displayScore]);

  return (
    <View style={styles.scoreWrapper}>
      <Animated.Text 
        style={[
          styles.score,
          { 
            transform: [{ scale: animatedValue }],
          },
          Platform.OS === 'android' ? styles.scoreAndroid : null
        ]}
      >
        {displayScore}
      </Animated.Text>
      {isLeader && (
        <Text style={[
          styles.leaderIcon,
          Platform.OS === 'android' ? styles.leaderIconAndroid : null
        ]}>👑</Text>
      )}
    </View>
  );
});

const Light = memo(({ delay }) => {
  const opacity = React.useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animate = () => {
      const duration = Platform.OS === 'android' ? 500 : 600;
      const delayMs = Platform.OS === 'android' ? delay * 80 : delay * 100;
      
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: duration,
          delay: delayMs,
          useNativeDriver: true,
          easing: Easing.inOut(Easing.ease),
        }),
        Animated.timing(opacity, {
          toValue: 0.3,
          duration: duration,
          useNativeDriver: true,
          easing: Easing.inOut(Easing.ease),
        }),
      ]).start(() => animate());
    };

    animate();
    
    return () => {
      opacity.stopAnimation();
    };
  }, []);

  return (
    <Animated.View style={[
      styles.light, 
      { opacity },
      Platform.OS === 'android' ? styles.lightAndroid : null
    ]} />
  );
});

const LightStrip = memo(() => (
  <View style={styles.lightStrip}>
    {[...Array(Platform.OS === 'android' ? 15 : 20)].map((_, i) => (
      <Light key={i} delay={i % 5} />
    ))}
  </View>
));

const TimerBar = memo(({ timeLeft, maxTime, isPaused }) => {
  const progress = timeLeft / maxTime;
  const scaleAnim = React.useRef(new Animated.Value(1)).current;
  const flashAnim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!isPaused) {
      if (timeLeft <= 10) {
        Animated.loop(
          Animated.sequence([
            Animated.timing(flashAnim, {
              toValue: 1,
              duration: timeLeft <= 5 ? 300 : 500,
              useNativeDriver: false,
            }),
            Animated.timing(flashAnim, {
              toValue: 0,
              duration: timeLeft <= 5 ? 300 : 500,
              useNativeDriver: false,
            }),
          ])
        ).start();
        
        Animated.loop(
          Animated.sequence([
            Animated.timing(scaleAnim, {
              toValue: Platform.OS === 'android' ? 1.05 : 1.08,
              duration: timeLeft <= 5 ? 300 : 500,
              useNativeDriver: true,
            }),
            Animated.timing(scaleAnim, {
              toValue: 1,
              duration: timeLeft <= 5 ? 300 : 500,
              useNativeDriver: true,
            }),
          ])
        ).start();
        
        if (Platform.OS === 'android' && timeLeft === 5) {
          try {
            Vibration.vibrate(50);
          } catch (e) {
          }
        }
      } else {
        flashAnim.setValue(0);
        scaleAnim.setValue(1);
      }
    }
    
    return () => {
      scaleAnim.stopAnimation();
      flashAnim.stopAnimation();
    };
  }, [timeLeft, isPaused]);

  return (
    <View style={styles.timerContainer}>
      <View style={styles.gameShowLights}>
        {Array.from({ length: 10 }).map((_, index) => {
          const lightPosition = index / 10;
          const isLightOn = lightPosition <= progress;
          
          return (
            <Animated.View 
              key={`light-${index}`} 
              style={[
                styles.gameShowLight,
                isLightOn && (timeLeft <= 5 ? styles.gameShowLightUrgent : styles.gameShowLightOn),
                isLightOn && timeLeft <= 5 && {
                  transform: [{ scale: scaleAnim }]
                }
              ]}
            />
          );
        })}
      </View>
    </View>
  );
});

const FireText = memo(({ text, isHot }) => {
  const scaleAnim = React.useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isHot) {
      const duration = Platform.OS === 'android' ? 400 : 500;
      
      Animated.loop(
        Animated.sequence([
          Animated.timing(scaleAnim, {
            toValue: Platform.OS === 'android' ? 1.03 : 1.05,
            duration: duration,
            useNativeDriver: true,
          }),
          Animated.timing(scaleAnim, {
            toValue: 1,
            duration: duration,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      scaleAnim.setValue(1);
    }
    
    return () => {
      scaleAnim.stopAnimation();
    };
  }, [isHot]);

  return (
    <View style={styles.nameContainer}>
      <Animated.Text
        style={[
          styles.playerName,
          {
            transform: [{ scale: scaleAnim }],
            color: isHot ? '#FFA500' : '#FFFFFF',
          },
          Platform.OS === 'android' ? styles.playerNameAndroid : null
        ]}
      >
        {text}
      </Animated.Text>
      {isHot && (
        <Text style={[
          styles.streakIcon,
          Platform.OS === 'android' ? styles.streakIconAndroid : null
        ]}>🔥</Text>
      )}
    </View>
  );
});

const PlayerScore = memo(({ 
  playerName, 
  score, 
  showScores, 
  isLeader,
  streakCount = 0,
  isHighlighted 
}) => {
  const scaleAnim = React.useRef(new Animated.Value(1)).current;
  const isHot = streakCount >= 3;
  const displayScore = score || 0;

  useEffect(() => {
    if (isHighlighted) {
      const frictionValue = Platform.OS === 'android' ? 4 : 3;
      const toValue = Platform.OS === 'android' ? 1.05 : 1.1;
      
      Animated.sequence([
        Animated.spring(scaleAnim, {
          toValue: toValue,
          useNativeDriver: true,
          friction: frictionValue,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: true,
          friction: frictionValue,
        }),
      ]).start();
    }
    
    return () => {
      scaleAnim.stopAnimation();
    };
  }, [isHighlighted]);

  return (
    <Animated.View style={[
      styles.playerScore,
      { transform: [{ scale: scaleAnim }] }
    ]}>
      <View style={[
        styles.scoreContainer,
        isLeader && styles.leaderContainer,
        isHot && styles.hotContainer,
        Platform.OS === 'android' && isLeader && styles.leaderContainerAndroid,
        Platform.OS === 'android' && isHot && styles.hotContainerAndroid,
        Platform.OS === 'android' && styles.scoreContainerAndroid
      ]}>
        <FireText 
          text={playerName}
          isHot={isHot}
        />
        {showScores && (
          <AnimatedScore 
            score={displayScore} 
            isLeader={isLeader}
          />
        )}
      </View>
      <View style={[
        styles.lightBar,
        isHot && styles.hotLightBar,
        Platform.OS === 'android' && isHot && styles.hotLightBarAndroid
      ]} />
    </Animated.View>
  );
});

const ScoreBanner = ({ 
  players = [], 
  scores = [], 
  showScores = true, 
  toggleScores,
  currentPlayer = null,
  timeLeft,
  maxTime,
  isPaused = false
}) => {
  const [streaks, setStreaks] = useState(new Array(players.length).fill(0));
  const [previousScores, setPreviousScores] = useState(new Array(players.length).fill(0));
  
  const safeScores = React.useMemo(() => {
    return scores.map(score => score || 0);
  }, [scores]);
  
  const maxScore = React.useMemo(() => {
    return Math.max(...safeScores);
  }, [safeScores]);
  
  const scrollViewRef = useRef(null);
  const scrollTimer = useRef(null);
  const scrollPosition = useRef(0);
  const scrollWidth = useRef(0);
  const containerWidth = useRef(0);
  const isScrolling = useRef(false);

  useEffect(() => {
    if (players.length > 3 && scrollViewRef.current) {
      const startAutoScroll = () => {
        if (scrollTimer.current) {
          clearInterval(scrollTimer.current);
        }

        if (scrollWidth.current > containerWidth.current) {
          scrollTimer.current = setInterval(() => {
            if (!isScrolling.current) {
              scrollPosition.current += 1;
              
              if (scrollPosition.current > scrollWidth.current - containerWidth.current) {
                scrollPosition.current = 0;
                
                scrollViewRef.current?.scrollTo({
                  x: 0,
                  animated: false
                });
              } else {
                scrollViewRef.current?.scrollTo({
                  x: scrollPosition.current,
                  animated: true
                });
              }
            }
          }, 50);
        }
      };

      const initTimer = setTimeout(() => {
        startAutoScroll();
      }, 1000);

      setTimeout(() => {
        if (scrollViewRef.current) {
          scrollViewRef.current.measure((x, y, width, height, pageX, pageY) => {
            containerWidth.current = width;
          });
        }
      }, 500);

      return () => {
        clearTimeout(initTimer);
        if (scrollTimer.current) {
          clearInterval(scrollTimer.current);
        }
      };
    }
  }, [players.length]);

  const handleContentSizeChange = (width) => {
    scrollWidth.current = width;
  };

  const handleLayout = (event) => {
    containerWidth.current = event.nativeEvent.layout.width;
  };

  const handleScrollBeginDrag = () => {
    isScrolling.current = true;
  };

  const handleScrollEndDrag = (event) => {
    scrollPosition.current = event.nativeEvent.contentOffset.x;
    
    setTimeout(() => {
      isScrolling.current = false;
    }, 3000);
  };

  useEffect(() => {
    if (currentPlayer !== null && currentPlayer < safeScores.length) {
      const newStreaks = [...streaks];
      
      const currentPlayerScore = safeScores[currentPlayer];
      const previousPlayerScore = previousScores[currentPlayer] || 0;
      
      if (currentPlayerScore > previousPlayerScore) {
        newStreaks[currentPlayer]++;
        
        if (Platform.OS === 'android' && newStreaks[currentPlayer] === 3) {
          try {
            Vibration.vibrate(100);
          } catch (e) {
          }
        }
      } else {
        newStreaks[currentPlayer] = 0;
      }

      players.forEach((_, index) => {
        if (index !== currentPlayer) {
          newStreaks[index] = 0;
        }
      });

      const streaksChanged = JSON.stringify(newStreaks) !== JSON.stringify(streaks);
      const scoresChanged = JSON.stringify(safeScores) !== JSON.stringify(previousScores);
      
      if (streaksChanged) {
        setStreaks(newStreaks);
      }
      
      if (scoresChanged) {
        setPreviousScores([...safeScores]);
      }
    }
  }, [safeScores, currentPlayer, players.length]);

  const renderToggleButton = () => {
    if (Platform.OS === 'android') {
      return (
        <TouchableOpacity 
          style={[styles.toggleButton, styles.toggleButtonAndroid]} 
          onPress={toggleScores}
          activeOpacity={0.6}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={[styles.toggleButtonText, styles.toggleButtonTextAndroid]}>
            {showScores ? "↑" : "↓"}
          </Text>
        </TouchableOpacity>
      );
    }
    
    return (
      <TouchableOpacity 
        style={styles.toggleButton} 
        onPress={toggleScores}
        activeOpacity={0.7}
      >
        <Text style={styles.toggleButtonText}>
          {showScores ? "↑" : "↓"}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.wrapper}>
      <View style={[
        styles.bannerContainer,
        Platform.OS === 'android' ? styles.bannerContainerAndroid : null
      ]}>
        <View style={styles.topDecoration}>
          <LightStrip />
        </View>
        
        <View style={styles.mainContent}>
          {renderToggleButton()}
          
          <ScrollView 
            ref={scrollViewRef}
            horizontal 
            showsHorizontalScrollIndicator={false} 
            contentContainerStyle={styles.scrollContainer}
            overScrollMode={Platform.OS === 'android' ? 'never' : 'auto'}
            bounces={Platform.OS === 'ios'}
            removeClippedSubviews={Platform.OS === 'android'}
            onScrollBeginDrag={handleScrollBeginDrag}
            onScrollEndDrag={handleScrollEndDrag}
            onContentSizeChange={handleContentSizeChange}
            onLayout={handleLayout}
          >
            {players.map((playerName, index) => (
              <PlayerScore
                key={`player-${index}`}
                playerName={playerName}
                score={safeScores[index]}
                showScores={showScores}
                isLeader={safeScores[index] === maxScore && maxScore > 0}
                streakCount={streaks[index]}
                isHighlighted={currentPlayer === index}
              />
            ))}
          </ScrollView>
        </View>

        {timeLeft !== undefined && (
          <TimerBar
            timeLeft={timeLeft}
            maxTime={maxTime}
            isPaused={isPaused}
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    backgroundColor: 'transparent',
  },
  bannerContainer: {
    width: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    borderBottomWidth: 2,
    borderColor: '#FFD700',
    paddingBottom: 10,
  },
  bannerContainerAndroid: {
    borderBottomWidth: 1.5,
    paddingBottom: 8,
    elevation: 6,
  },
  topDecoration: {
    height: 8,
    width: '100%',
    backgroundColor: '#FFD700',
    overflow: 'hidden',
  },
  lightStrip: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    height: '100%',
  },
  light: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    marginHorizontal: 2,
  },
  lightAndroid: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  mainContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingTop: 10,
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingRight: 20,
  },
  playerScore: {
    marginHorizontal: 5,
    minWidth: 100,
  },
  scoreContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreContainerAndroid: {
    padding: 6,
    borderWidth: 1,
    elevation: 3,
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  scoreWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerName: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  playerNameAndroid: {
    fontSize: 14,
    fontWeight: '700',
    textShadowColor: undefined,
    textShadowOffset: undefined,
    textShadowRadius: undefined,
    elevation: 2,
  },
  score: {
    color: '#FFD700',
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  scoreAndroid: {
    fontSize: 22,
    fontWeight: '700',
    textShadowColor: undefined,
    textShadowOffset: undefined,
    textShadowRadius: undefined,
    elevation: 3,
  },
  toggleButton: {
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFD700',
    borderRadius: 15,
    marginRight: 10,
  },
  toggleButtonAndroid: {
    width: 28,
    height: 28,
    borderRadius: 14,
    elevation: 4,
  },
  toggleButtonText: {
    color: '#000',
    fontSize: 18,
    fontWeight: 'bold',
  },
  toggleButtonTextAndroid: {
    fontSize: 16,
    fontWeight: '700',
  },
  leaderIcon: {
    fontSize: 16,
    marginLeft: 5,
  },
  leaderIconAndroid: {
    fontSize: 14,
  },
  streakIcon: {
    fontSize: 14,
    marginLeft: 5,
  },
  streakIconAndroid: {
    fontSize: 12,
  },

  timerContainer: {
    width: '100%',
    position: 'absolute',
    bottom: -2,
    alignItems: 'center',
  },
  
  gameShowLights: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '96%',
    position: 'absolute',
    bottom: -5,
    alignSelf: 'center',
  },
  gameShowLight: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    marginHorizontal: 2,
  },
  gameShowLightOn: {
    backgroundColor: '#FFD700',
    borderColor: '#FFD700',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 8,
    ...Platform.select({
      android: {
        elevation: 6,
      }
    }),
  },
  gameShowLightUrgent: {
    backgroundColor: '#FF3D00',
    borderColor: '#FF3D00',
    shadowColor: '#FF3D00',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 8,
    ...Platform.select({
      android: {
        elevation: 6,
      }
    }),
  },
  
  leaderContainer: {
    borderColor: '#FFD700',
    borderWidth: 2,
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 5,
    elevation: 5,
  },
  leaderContainerAndroid: {
    borderWidth: 1.5,
    shadowColor: undefined,
    shadowOffset: undefined,
    shadowOpacity: undefined,
    shadowRadius: undefined,
    elevation: 6,
  },
  hotContainer: {
    borderColor: '#FF4500',
    borderWidth: 2,
    shadowColor: '#FF4500',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 5,
    elevation: 5,
  },
  hotContainerAndroid: {
    borderWidth: 1.5,
    shadowColor: undefined,
    shadowOffset: undefined,
    shadowOpacity: undefined,
    shadowRadius: undefined,
    elevation: 6,
  },
  lightBar: {
    height: 2,
    width: '100%',
    backgroundColor: '#FFD700',
    marginTop: 2,
    opacity: 0.7,
  },
  hotLightBar: {
    backgroundColor: '#FF4500',
    shadowColor: '#FF4500',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 5,
    elevation: 5,
  },
  hotLightBarAndroid: {
    shadowColor: undefined,
    shadowOffset: undefined,
    shadowOpacity: undefined,
    shadowRadius: undefined,
    elevation: 4,
  },
});

export default memo(ScoreBanner);