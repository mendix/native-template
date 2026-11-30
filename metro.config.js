const { getDefaultConfig, mergeConfig } = require("@react-native/metro-config");

// Packages that widgets may import lazily without declaring them as native dependencies.
// They are only installed when another widget or JS action in the project needs them
// (e.g. Firebase is installed by the "Get push notification token" action). When they are
// not installed, they resolve to an empty module so the app still bundles.
const OPTIONAL_PACKAGES = [/^@react-native-firebase\//];

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
    resolver: {
        resolveRequest: (context, moduleName, platform) => {
            try {
                return context.resolveRequest(context, moduleName, platform);
            } catch (error) {
                if (OPTIONAL_PACKAGES.some(pattern => pattern.test(moduleName))) {
                    return { type: "empty" };
                }
                throw error;
            }
        }
    }
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
