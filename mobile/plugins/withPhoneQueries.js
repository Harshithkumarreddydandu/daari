const { withAndroidManifest } = require('@expo/config-plugins');

const PHONE_INTENTS = [
  { action: 'android.intent.action.DIAL', scheme: 'tel' },
  { action: 'android.intent.action.CALL', scheme: 'tel' },
  { action: 'android.intent.action.SENDTO', scheme: 'smsto' },
  { action: 'android.intent.action.VIEW', scheme: 'sms' },
];

/**
 * Declare Android 11+ <queries> intents so tel:/sms:/dialer resolution stays visible on release builds.
 */
module.exports = function withPhoneQueries(config) {
  return withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    manifest.queries = Array.isArray(manifest.queries) ? manifest.queries : [{}];
    if (!manifest.queries.length) manifest.queries.push({});
    const query = manifest.queries[0];
    query.intent = Array.isArray(query.intent) ? query.intent : [];
    for (const item of PHONE_INTENTS) {
      const exists = query.intent.some(
        (entry) =>
          entry.action?.[0]?.$?.['android:name'] === item.action &&
          entry.data?.[0]?.$?.['android:scheme'] === item.scheme,
      );
      if (!exists) {
        query.intent.push({
          action: [{ $: { 'android:name': item.action } }],
          data: [{ $: { 'android:scheme': item.scheme } }],
        });
      }
    }
    return mod;
  });
};
