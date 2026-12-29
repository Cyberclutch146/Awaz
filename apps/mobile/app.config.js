// app.json with what depends on the build. The same settings must be there for `expo prebuild` and for Gradle.
const withReleaseSigning = require('./plugins/with-release-signing');

module.exports = ({ config }) => {
  const { EXPO_PUBLIC_SMS, EXPO_PUBLIC_BUILD, AWAZ_VERSION_CODE, AWAZ_VERSION } = process.env;
  // D76: to look at on a phone. Without these permissions Android itself lets nothing out, whatever the code does.
  const look = EXPO_PUBLIC_BUILD === 'try';
  const outside = ['EXPO_PUBLIC_API_URL', 'EXPO_PUBLIC_WEB_URL', 'EXPO_PUBLIC_SIMULATED_112', 'EXPO_PUBLIC_TEST_CONTACTS'].filter((name) => process.env[name]);
  if (look && outside.length) throw new Error(`EXPO_PUBLIC_BUILD=try contacts nobody: leave out ${outside.join(', ')}`);
  const code = Number(AWAZ_VERSION_CODE || 1);
  if (!Number.isInteger(code) || code < 1) throw new Error('AWAZ_VERSION_CODE must be a whole number from 1');
  return withReleaseSigning({
    ...config,
    ...(look && { name: 'Awaz Test' }),
    ...(AWAZ_VERSION && { version: AWAZ_VERSION }),
    android: {
      ...config.android,
      versionCode: code,
      blockedPermissions: [
        // Expo's template asks for these; Awaz uses none of them.
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.SYSTEM_ALERT_WINDOW',
        // D69: the build for a store that does not allow it.
        ...(EXPO_PUBLIC_SMS === 'hand' || look ? ['android.permission.SEND_SMS'] : []),
        ...(look ? ['android.permission.CALL_PHONE', 'android.permission.INTERNET'] : []),
      ],
    },
  });
};
