import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { revealDurationMs } from './logo-reveal-model.mjs';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

type Props = {
  visible: boolean;
  skip?: boolean;
  onDone: () => void;
};

/**
 * Full-screen two-second launch brand reveal running transforms and opacity on the UI runtime.
 */
export function LogoReveal({ visible, skip = false, onDone }: Props) {
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const [laidOut, setLaidOut] = useState(false);
  const finished = useRef(false);
  const doneTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stageOpacity = useSharedValue(1);
  const stageScale = useSharedValue(1);
  const auraOpacity = useSharedValue(0.14);
  const auraScale = useSharedValue(0.95);
  const logoOpacity = useSharedValue(1);
  const logoScale = useSharedValue(0.94);
  const ringOneScale = useSharedValue(0.92);
  const ringOneOpacity = useSharedValue(0);
  const ringTwoScale = useSharedValue(0.92);
  const ringTwoOpacity = useSharedValue(0);
  const titleOpacity = useSharedValue(0);
  const titleY = useSharedValue(14);
  const subOpacity = useSharedValue(0);
  const subY = useSharedValue(10);
  const trackOpacity = useSharedValue(0);
  const beaconX = useSharedValue(-54);
  const destinationPulse = useSharedValue(0.92);

  function finish() {
    if (finished.current) return;
    finished.current = true;
    if (doneTimer.current) {
      clearTimeout(doneTimer.current);
      doneTimer.current = null;
    }
    onDone();
  }

  function dismissNow() {
    if (finished.current) return;
    if (doneTimer.current) {
      clearTimeout(doneTimer.current);
      doneTimer.current = null;
    }
    stageOpacity.set(withTiming(0, { duration: 140, easing: EASE_OUT, reduceMotion: ReduceMotion.System }));
    doneTimer.current = setTimeout(finish, 150);
  }

  useEffect(() => {
    if (skip || !visible) {
      void SplashScreen.hideAsync().catch(() => {});
    }
    if (skip && visible) finish();
  }, [skip, visible]);

  useEffect(() => {
    // Wait until the reveal view has actually laid out so cold-boot splash time does not eat the 2s reveal.
    if (!visible || skip || !laidOut || finished.current) return;
    let cancelled = false;
    let rafId = 0;
    rafId = requestAnimationFrame(() => {
      if (cancelled || finished.current) return;
      void SplashScreen.hideAsync().catch(() => {});
      const totalMs = revealDurationMs(Boolean(reducedMotion));

      if (reducedMotion) {
        auraOpacity.set(0.24);
        auraScale.set(1);
        logoOpacity.set(1);
        logoScale.set(1);
        titleOpacity.set(withTiming(1, { duration: 180, easing: EASE_OUT }));
        titleY.set(0);
        subOpacity.set(withTiming(1, { duration: 180, easing: EASE_OUT }));
        subY.set(0);
        trackOpacity.set(0);
        stageOpacity.set(withDelay(totalMs - 160, withTiming(0, { duration: 160, easing: EASE_OUT })));
        doneTimer.current = setTimeout(finish, totalMs);
        return;
      }

      auraOpacity.set(withTiming(0.34, { duration: 520, easing: EASE_OUT }));
      auraScale.set(withTiming(1.12, { duration: 950, easing: EASE_OUT }));

      logoScale.set(withTiming(1, { duration: 520, easing: EASE_OUT }));

      ringOneOpacity.set(
        withDelay(
          160,
          withSequence(
            withTiming(0.55, { duration: 180, easing: EASE_OUT }),
            withTiming(0, { duration: 880, easing: EASE_OUT }),
          ),
        ),
      );
      ringOneScale.set(withDelay(160, withTiming(1.56, { duration: 1060, easing: EASE_OUT })));

      ringTwoOpacity.set(
        withDelay(
          420,
          withSequence(
            withTiming(0.42, { duration: 180, easing: EASE_OUT }),
            withTiming(0, { duration: 840, easing: EASE_OUT }),
          ),
        ),
      );
      ringTwoScale.set(withDelay(420, withTiming(1.78, { duration: 1020, easing: EASE_OUT })));

      titleOpacity.set(withDelay(240, withTiming(1, { duration: 440, easing: EASE_OUT })));
      titleY.set(withDelay(240, withTiming(0, { duration: 500, easing: EASE_OUT })));

      subOpacity.set(withDelay(380, withTiming(1, { duration: 400, easing: EASE_OUT })));
      subY.set(withDelay(380, withTiming(0, { duration: 440, easing: EASE_OUT })));

      trackOpacity.set(withDelay(460, withTiming(1, { duration: 280, easing: EASE_OUT })));
      beaconX.set(withDelay(520, withTiming(54, { duration: 920, easing: EASE_IN_OUT })));
      destinationPulse.set(withDelay(1400, withTiming(1.16, { duration: 220, easing: EASE_OUT })));

      stageOpacity.set(withDelay(1640, withTiming(0, { duration: 360, easing: EASE_OUT })));
      stageScale.set(withDelay(1640, withTiming(1.03, { duration: 360, easing: EASE_OUT })));

      doneTimer.current = setTimeout(finish, totalMs);
    });
    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (doneTimer.current) clearTimeout(doneTimer.current);
    };
  }, [visible, skip, laidOut, reducedMotion]);

  const stageStyle = useAnimatedStyle(() => ({
    opacity: stageOpacity.get(),
    transform: [{ scale: stageScale.get() }],
  }));
  const auraStyle = useAnimatedStyle(() => ({
    opacity: auraOpacity.get(),
    transform: [{ scale: auraScale.get() }],
  }));
  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.get(),
    transform: [{ scale: logoScale.get() }],
  }));
  const ringOneStyle = useAnimatedStyle(() => ({
    opacity: ringOneOpacity.get(),
    transform: [{ scale: ringOneScale.get() }],
  }));
  const ringTwoStyle = useAnimatedStyle(() => ({
    opacity: ringTwoOpacity.get(),
    transform: [{ scale: ringTwoScale.get() }],
  }));
  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.get(),
    transform: [{ translateY: titleY.get() }],
  }));
  const subStyle = useAnimatedStyle(() => ({
    opacity: subOpacity.get(),
    transform: [{ translateY: subY.get() }],
  }));
  const trackStyle = useAnimatedStyle(() => ({
    opacity: trackOpacity.get(),
  }));
  const beaconStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: beaconX.get() }],
  }));
  const destDotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: destinationPulse.get() }],
  }));

  if (!visible || skip) return null;

  return (
    <Animated.View
      accessibilityViewIsModal
      accessibilityLabel="Daari opening reveal"
      onLayout={() => {
        if (!laidOut) setLaidOut(true);
      }}
      style={[s.overlay, stageStyle]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Skip opening animation"
        onPress={dismissNow}
        style={[s.skipButton, { top: Math.max(18, insets.top + 10) }]}
        hitSlop={10}
      >
        <Text style={s.skipText}>Skip ›</Text>
      </Pressable>

      <Pressable onPress={dismissNow} style={s.centerStage}>
        <View style={s.markStage}>
          <Animated.View style={[s.auraGlow, auraStyle]} />
          <Animated.View style={[s.sonarRing, ringOneStyle]} />
          <Animated.View style={[s.sonarRing, s.sonarRingOuter, ringTwoStyle]} />
          <Animated.View style={[s.iconFrame, logoStyle]}>
            <Image
              accessible={false}
              source={require('../assets/brand/app-icon.png')}
              style={s.icon}
            />
          </Animated.View>
        </View>

        <Animated.View style={[s.wordmarkRow, titleStyle]}>
          <Text style={s.wordmark}>
            daari<Text style={s.dot}>.</Text>
          </Text>
        </Animated.View>

        <Animated.View style={subStyle}>
          <Text style={s.subtitle}>EVERY STOP · ON TIME</Text>
        </Animated.View>

        <Animated.View style={[s.routePill, trackStyle]}>
          <View style={s.originDot} />
          <View style={s.routeRail} />
          <Animated.View style={[s.beaconOrb, beaconStyle]} />
          <Animated.View style={[s.destinationDot, destDotStyle]} />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    zIndex: 100,
    backgroundColor: '#0d261f',
    justifyContent: 'center',
    alignItems: 'center',
  },
  skipButton: {
    position: 'absolute',
    right: 20,
    zIndex: 102,
    minWidth: 64,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2d5c4e',
    backgroundColor: '#133329',
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    color: '#c7dfd0',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  centerStage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  markStage: {
    width: 170,
    height: 170,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  auraGlow: {
    position: 'absolute',
    width: 164,
    height: 164,
    borderRadius: 82,
    backgroundColor: '#ddf5a1',
  },
  sonarRing: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 2,
    borderColor: '#ddf5a1',
  },
  sonarRingOuter: {
    borderWidth: 1.5,
    borderColor: '#9ed296',
  },
  iconFrame: {
    width: 96,
    height: 96,
    borderRadius: 28,
    padding: 4,
    backgroundColor: '#183f35',
    borderWidth: 1.5,
    borderColor: '#ddf5a180',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 10,
  },
  icon: {
    width: 84,
    height: 84,
    borderRadius: 22,
  },
  wordmarkRow: {
    alignItems: 'center',
  },
  wordmark: {
    fontSize: 48,
    lineHeight: 54,
    fontWeight: '800',
    letterSpacing: -2.1,
    color: '#f3f6f1',
  },
  dot: {
    color: '#ddf5a1',
  },
  subtitle: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2.4,
    color: '#a9ccb8',
  },
  routePill: {
    marginTop: 28,
    width: 156,
    height: 30,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#254e42',
    backgroundColor: '#123128',
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  originDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#9cc2ad',
  },
  routeRail: {
    flex: 1,
    height: 2,
    marginHorizontal: 8,
    backgroundColor: '#275749',
    borderRadius: 1,
  },
  beaconOrb: {
    position: 'absolute',
    left: '50%',
    marginLeft: -5,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#ddf5a1',
  },
  destinationDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#ddf5a1',
  },
});
