import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Text,
  Platform,
  Image,
  useWindowDimensions,
} from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';

const VideoSplashScreen = ({ onFinish }) => {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [isLoading, setIsLoading] = useState(true);
  const [useStaticFallback, setUseStaticFallback] = useState(false);

  const finishedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const player = useVideoPlayer(require('./assets/splash.mp4'), (instance) => {
    instance.loop = false;
    instance.volume = 0;
  });

  const completeSplash = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    try {
      player?.pause?.();
    } catch (e) {
      // Ignore if already stopped
    }
    onFinishRef.current?.();
  }, [player]);

  // Static fallback timer (4s)
  useEffect(() => {
    if (!useStaticFallback || finishedRef.current) return;

    setIsLoading(false);
    const timer = setTimeout(() => {
      console.log('Static splash finished');
      completeSplash();
    }, 4000);

    return () => clearTimeout(timer);
  }, [useStaticFallback, completeSplash]);

  // Video playback & listeners (attached once per player instance)
  useEffect(() => {
    if (useStaticFallback || finishedRef.current) return;

    console.log('Platform:', Platform.OS, 'Static fallback: false');

    let fallbackTimer;
    let playingSub;
    let finishSub;
    let statusSub;

    try {
      playingSub = player.addListener('playingChange', (isPlaying) => {
        console.log('Video playing:', isPlaying);
        if (isPlaying) {
          setIsLoading(false);
        }
      });

      finishSub = player.addListener('playToEnd', () => {
        console.log('Video finished - calling onFinish once');
        clearTimeout(fallbackTimer);
        completeSplash();
      });

      statusSub = player.addListener('statusChange', (status) => {
        console.log('Video status:', status);
        if (status === 'error' && !finishedRef.current) {
          console.log('Video error - switching to static');
          clearTimeout(fallbackTimer);
          setUseStaticFallback(true);
        }
      });

      player.play();

      fallbackTimer = setTimeout(() => {
        if (!finishedRef.current) {
          console.log('Video timeout - switching to static');
          setUseStaticFallback(true);
        }
      }, 8000);
    } catch (error) {
      console.log('Video init error:', error);
      setUseStaticFallback(true);
    }

    return () => {
      playingSub?.remove();
      finishSub?.remove();
      statusSub?.remove();
      clearTimeout(fallbackTimer);
    };
  }, [player, useStaticFallback, completeSplash]);

  if (useStaticFallback) {
    return (
      <View style={[styles.container, { width: screenWidth, height: screenHeight }]}>
        <Image
          source={require('./assets/splash.jpg')}
          style={[styles.staticImage, { width: screenWidth, height: screenHeight }]}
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
    <View style={[styles.container, { width: screenWidth, height: screenHeight }]}>
      <View style={[styles.backgroundLayer, { width: screenWidth, height: screenHeight }]} />
      <VideoView
        style={[{ width: screenWidth, height: screenHeight, backgroundColor: 'transparent', zIndex: 1 }]}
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
  },
  backgroundLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: 'black',
    zIndex: 0,
  },
  staticImage: {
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