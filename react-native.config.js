
module.exports = {
  project: {
    ios: {},
    android: {
      sourceDir: './android',
      manifestPath: 'app/src/main/AndroidManifest.xml',
      packageName: 'org.kusmus',
    },
  },
  assets: ['./src/assets/fonts'],
  dependencies: {
    'react-native-code-push': {
      platforms: {
        android: {
          sourceDir: '../node_modules/react-native-code-push/android/app',
        },
      },
    },
  },
};
