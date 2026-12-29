// app.json with what depends on the build. The same settings must be there for `expo prebuild` and for Gradle.
const withReleaseSigning = require('./plugins/with-release-signing');

module.exports = ({ config }) => {
  const { EXPO_PUBLIC_SMS, EXPO_PUBLIC_BUILD, AWAZ_VERSION_CODE, AWAZ_VERSION } = process.env;
  // D77: an install file that really texts and calls the person's contacts. It needs no internet and gets none.
  const own = EXPO_PUBLIC_BUILD === 'contacts';
  const outside = ['EXPO_PUBLIC_API_URL', 'EXPO_PUBLIC_WEB_URL', 'EXPO_PUBLIC_SIMULATED_112', 'EXPO_PUBLIC_TEST_CONTACTS'].filter((name) => process.env[name]);
  if (own && outside.length) throw new Error(`EXPO_PUBLIC_BUILD=contacts knows only the person's own contacts: leave out ${outside.join(', ')}`);
  const code = Number(AWAZ_VERSION_CODE || 1);
  if (!Number.isInteger(code) || code < 1) throw new Error('AWAZ_VERSION_CODE must be a whole number from 1');
  return withReleaseSigning({
    ...config,
    ...(own && { name: 'Awaz Test' }),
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
        ...(EXPO_PUBLIC_SMS === 'hand' ? ['android.permission.SEND_SMS'] : []),
        ...(own ? ['android.permission.INTERNET'] : []),
      ],
    },
  });
};
