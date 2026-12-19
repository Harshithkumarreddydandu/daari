import * as Haptics from 'expo-haptics';

/**
 * Fire a subtle selection haptic when the user switches a travel mode or visual toggle.
 */
export function tapSelection() {
  void Haptics.selectionAsync().catch(() => {});
}

/**
 * Fire a light physical impact haptic when the user commits a primary setup step.
 */
export function tapConfirm() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/**
 * Fire a success notification haptic when test sound or journey arming completes.
 */
export function tapSuccess() {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}
