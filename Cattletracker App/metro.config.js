// Metro configuration for GrazeGuard.
//
// React Navigation v7 ships ESM output (`"type": "module"` inside
// node_modules/@react-navigation/core/lib/module) and its internal imports use
// explicit `.js` extensions (e.g. `export { usePreventRemove } from
// "./usePreventRemove.js"`). Metro can only follow those imports when package
// exports resolution is enabled, so we turn it on explicitly here.
//
// We also re-enable `.cjs` / `.mjs` as source extensions because several
// transitive deps (e.g. `@react-navigation/routers`) ship `.cjs` entry points.

const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.unstable_enablePackageExports = true;
config.resolver.unstable_conditionNames = ['require', 'import', 'react-native', 'default'];

config.resolver.sourceExts = Array.from(
  new Set([...(config.resolver.sourceExts ?? []), 'cjs', 'mjs']),
);

module.exports = config;
