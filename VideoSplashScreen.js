import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Dimensions, ActivityIndicator, Text, Platform, Image } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const VideoSplashScreen = ({ onFinish }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [useStaticFallback, setUseStaticFallback] = useState(false); // Don't default to static on Android
  const [videoError, setVideoError] = useState(false);
  const [videoFinished, setVideoFinished] = useState(false);
  
  const player = useVideoPlayer(require('./assets/halloweensplash.mp4'), (player) => {
    player.loop = false;
    player.volume = 1.0;
  });

  useEffect(() => {
    console.log('Platform:', Platform.OS, 'Static fallback:', useStaticFallback);
    
    if (useStaticFallback) {
      setIsLoading(false);
      
      const timer = setTimeout(() => {
        console.log('Static splash finished');
        onFinish();
      }, 4000);

      return () => clearTimeout(timer);
    } else {
      try {
        player.play();
        let fallbackTimer;
        
        const playingSubscription = player.addListener('playingChange', (isPlaying) => {
          console.log('Video playing:', isPlaying);
          if (isPlaying && isLoading && !videoError) {
            console.log('Video loaded and playing');
            setIsLoading(false);
          }
        });

        const finishSubscription = player.addListener('playToEnd', () => {
          console.log('Video finished - calling onFinish immediately');
          setVideoFinished(true);
          clearTimeout(fallbackTimer);
          onFinish(); // Call immediately when video ends
        });

        const statusSubscription = player.addListener('statusChange', (status) => {
          console.log('Video status:', status);
          if (status === 'error' && !videoFinished) {
            console.log('Video error - switching to static');
            clearTimeout(fallbackTimer);
            setVideoError(true);
            setUseStaticFallback(true);
          }
        });

        // Increase timeout to 8 seconds and add extra logging
        fallbackTimer = setTimeout(() => {
          if (!videoFinished) {
            console.log('Video timeout - video may not have finished properly, switching to static');
            setUseStaticFallback(true);
          }
        }, 8000); // Increased from 6 to 8 seconds

        return () => {
          playingSubscription?.remove();
          finishSubscription?.remove();
          statusSubscription?.remove();
          clearTimeout(fallbackTimer);
        };
      } catch (error) {
        console.log('Video init error:', error);
        setUseStaticFallback(true);
      }
    }
  }, [useStaticFallback, player, isLoading, videoError, videoFinished, onFinish]);

  // Don't render static fallback if video finished successfully
  if (useStaticFallback && !videoFinished) {
    const getImageSource = () => {
      return require('./assets/splash.jpg');
    };

    return (
      <View style={styles.container}>
        <Image 
          source={getImageSource()}
          style={styles.staticImage}
          resizeMode="cover"
          onError={(error) => console.log('Image load error:', error)}
          onLoad={() => console.log('Static image loaded successfully')}
        />
        {isLoading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#ffffff" />
            <Text style={styles.loadingText}>Loading...</Text>
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.backgroundLayer} />
      <VideoView
        style={styles.video}
        player={player}
        allowsFullscreen={false}
        allowsPictureInPicture={false}
        contentFit="cover"
        showsTimecodes={false}
        nativeControls={false}
      />
      
      {isLoading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#ffffff" />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'black',
    width: screenWidth,
    height: screenHeight,
  },
  backgroundLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: screenWidth,
    height: screenHeight,
    backgroundColor: 'black',
    zIndex: 0,
  },
  video: {
    width: screenWidth,
    height: screenHeight,
    backgroundColor: 'transparent',
    zIndex: 1,
  },
  staticImage: {
    width: screenWidth,
    height: screenHeight,
    position: 'absolute',
    top: 0,
    left: 0,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  loadingText: {
    color: '#ffffff',
    marginTop: 10,
    fontSize: 16,
    fontWeight: '500',
  },
});

export default VideoSplashScreen;