import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

const PULSE_EASE = Easing.bezier(0.23, 1, 0.32, 1);

/**
 * Google/Apple Maps–style live user location blue dot with an outer translucent accuracy pulse halo.
 */
export function BlueDot({ size = 16 }: { size?: number }) {
  const reduced = useReducedMotion();
  const haloScale = useSharedValue(0.95);
  const haloOpacity = useSharedValue(0.45);

  useEffect(() => {
    if (reduced) {
      haloScale.set(1);
      haloOpacity.set(0.32);
      return;
    }
    haloScale.set(withRepeat(withTiming(1.24, { duration: 1500, easing: PULSE_EASE }), -1, true));
    haloOpacity.set(withRepeat(withTiming(0.18, { duration: 1500, easing: PULSE_EASE }), -1, true));
  }, [reduced]);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: haloOpacity.get(),
    transform: [{ scale: haloScale.get() }],
  }));

  const outerSize = Math.round(size * 2.15);

  return (
    <View
      accessible
      accessibilityLabel="Your live GPS location"
      style={[styles.wrap, { width: outerSize, height: outerSize }]}
    >
      <Animated.View
        style={[
          styles.halo,
          { width: outerSize, height: outerSize, borderRadius: outerSize / 2 },
          haloStyle,
        ]}
      />
      <View
        style={[
          styles.core,
          { width: size, height: size, borderRadius: size / 2 },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    backgroundColor: '#2563eb',
  },
  core: {
    backgroundColor: '#2563eb',
    borderWidth: 2.5,
    borderColor: '#ffffff',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 4,
    elevation: 4,
  },
});
