import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  StyleSheet,
  Image,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';

const VIDEO_TIMEOUT_MS = 4500;
const STATIC_FALLBACK_MS = 2500;
const ARCADE_BG = '#12082E';

const VideoSplashScreen = ({ onFinish }) => {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [isVideoReady, setIsVideoReady] = useState(false);
  const [useStaticFallback, setUseStaticFallback] = useState(false);

  const finishedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const player = useVideoPlayer(require('./assets/splash.mp4'), (instance) => {
    instance.loop = false;
    instance.muted = true;
    instance.volume = 0;
  });

  const completeSplash = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    try {
      player?.pause?.();
    } catch {
      // Player already released or paused
    }
    onFinishRef.current?.();
  }, [player]);

  useEffect(() => {
    if (!useStaticFallback || finishedRef.current) return;
    const timer = setTimeout(completeSplash, STATIC_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [useStaticFallback, completeSplash]);

  useEffect(() => {
    if (useStaticFallback || finishedRef.current || !player) return;

    let fallbackTimer;
    const subs = [];

    try {
      subs.push(
        player.addListener('firstFrameRender', () => {
          setIsVideoReady(true);
        })
      );

      subs.push(
        player.addListener('playingChange', (payload) => {
          const playing =
            typeof payload === 'boolean' ? payload : Boolean(payload?.isPlaying);
          if (playing) setIsVideoReady(true);
        })
      );

      subs.push(
        player.addListener('statusChange', (payload) => {
          const status = typeof payload === 'string' ? payload : payload?.status;
          if (status === 'readyToPlay') {
            setIsVideoReady(true);
          } else if (status === 'error' && !finishedRef.current) {
            clearTimeout(fallbackTimer);
            setUseStaticFallback(true);
          }
        })
      );

      subs.push(
        player.addListener('playToEnd', () => {
          clearTimeout(fallbackTimer);
          completeSplash();
        })
      );

      player.play();

      fallbackTimer = setTimeout(() => {
        if (!finishedRef.current) {
          setUseStaticFallback(true);
        }
      }, VIDEO_TIMEOUT_MS);
    } catch {
      setUseStaticFallback(true);
    }

    return () => {
      subs.forEach((sub) => {
        try {
          sub?.remove?.();
        } catch {
          // Ignore cleanup errors on unmount
        }
      });
      clearTimeout(fallbackTimer);
    };
  }, [player, useStaticFallback, completeSplash]);

  return (
    <Pressable
      onPress={completeSplash}
      style={[styles.container, { width: screenWidth, height: screenHeight }]}
    >
      <Image
        source={require('./assets/splash.png')}
        style={[styles.layer, { width: screenWidth, height: screenHeight }]}
        resizeMode="cover"
      />

      {!useStaticFallback && (
        <VideoView
          style={[
            styles.layer,
            {
              width: screenWidth,
              height: screenHeight,
              opacity: isVideoReady ? 1 : 0,
              zIndex: 1,
            },
          ]}
          player={player}
          allowsFullscreen={false}
          allowsPictureInPicture={false}
          contentFit="cover"
          showsTimecodes={false}
          nativeControls={false}
        />
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ARCADE_BG,
  },
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});

export default VideoSplashScreen;
