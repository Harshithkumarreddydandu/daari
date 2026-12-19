import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

/**
 * Header brand lockup with the rounded forest Daari mark and wordmark.
 */
export function Brand() {
  return (
    <View accessible accessibilityLabel="Daari" style={styles.brand}>
      <View style={styles.frame}>
        <Image accessible={false} source={require('../assets/brand/app-icon.png')} style={styles.icon} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.wordmark}>
          daari<Text style={styles.dot}>.</Text>
        </Text>
        <Text style={styles.tag}>INDIA · JOURNEY GUARD</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  frame: {
    width: 46,
    height: 46,
    borderRadius: 14,
    padding: 2,
    backgroundColor: '#183f35',
    borderWidth: 1,
    borderColor: '#c9dac2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { width: 40, height: 40, borderRadius: 11 },
  copy: { justifyContent: 'center' },
  wordmark: { fontSize: 32, lineHeight: 36, fontWeight: '800', letterSpacing: -1.5, color: '#183f35' },
  dot: { color: '#658d42' },
  tag: { fontSize: 9, fontWeight: '700', letterSpacing: 1.4, color: '#5c7565', marginTop: 1 },
});
