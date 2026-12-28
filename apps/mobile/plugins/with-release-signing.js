// Expo's template signs a release with the debug key, which everybody has. Here a release is signed with the key the
// environment names, or not at all (D72). No key and no password is ever written into a file.
const { withAppBuildGradle } = require('expo/config-plugins');

const CONFIGS = `    signingConfigs {
        if (System.getenv('AWAZ_KEYSTORE')) {
            release {
                storeFile file(System.getenv('AWAZ_KEYSTORE'))
                storePassword System.getenv('AWAZ_KEYSTORE_PASSWORD')
                keyAlias System.getenv('AWAZ_KEY_ALIAS')
                keyPassword System.getenv('AWAZ_KEY_PASSWORD') ?: System.getenv('AWAZ_KEYSTORE_PASSWORD')
            }
        }
`;
const once = (text, find, put) => {
  if (text.split(find).length !== 2) throw new Error(`with-release-signing: expected exactly one ${find} in app/build.gradle`);
  return text.replace(find, () => put);
};

const change = (gradle) => {
  if (gradle.includes('AWAZ_KEYSTORE')) return gradle;
  const [before, types] = once(gradle, /    signingConfigs \{\n/, CONFIGS).split(/(?=    buildTypes \{)/);
  if (!types) throw new Error('with-release-signing: no buildTypes in app/build.gradle');
  // The last of the two: the first belongs to the debug build and stays.
  const at = types.lastIndexOf('signingConfig signingConfigs.debug');
  if (at < types.indexOf('release {')) throw new Error('with-release-signing: the release build type looks different');
  return before + types.slice(0, at) + "signingConfig signingConfigs.findByName('release')" + types.slice(at + 'signingConfig signingConfigs.debug'.length);
};

module.exports = (config) =>
  withAppBuildGradle(config, (c) => {
    c.modResults.contents = change(c.modResults.contents);
    return c;
  });
