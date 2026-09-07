const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

//const localPackagePaths = ['localpath/code/llama.rn'];

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */

const fs = require('fs');
const path = require('path');

// Override process.cwd() to return the real canonical C:\ path
const canonicalRoot = fs.realpathSync(__dirname);
process.cwd = () => canonicalRoot;

const projectRoot = canonicalRoot;

const defaultConfig = getDefaultConfig(projectRoot);
const {assetExts, sourceExts} = defaultConfig.resolver;

const config = {
  projectRoot: projectRoot,
  watchFolders: [projectRoot],
  resolver: {
    useWatchman: false,
    resolveRequest: (context, moduleName, platform) => {
      if (moduleName === 'phonemize' || moduleName.startsWith('phonemize/')) {
        return {
          filePath: path.resolve(projectRoot, 'phonemize-mock.js'),
          type: 'sourceFile',
        };
      }
      return context.resolveRequest(context, moduleName, platform);
    },
    //nodeModulesPaths: [...localPackagePaths], // update to resolver
    assetExts: assetExts.filter(ext => ext !== 'svg'),
    sourceExts: [...sourceExts, 'svg'],
  },
  transformer: {
    babelTransformerPath: require.resolve(
      'react-native-svg-transformer/react-native',
    ),
    getTransformOptions: async () => ({
      transform: {
        experimentalImportSupport: false,
        inlineRequires: true,
      },
    }),
    // Make sure decorators are properly transformed
    enableBabelRuntime: true,
  },
};

module.exports = mergeConfig(defaultConfig, config);
