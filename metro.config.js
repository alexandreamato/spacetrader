const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

config.transformer = {
  ...config.transformer,
  unstable_allowRequireContext: true,
};

// Fix "Cannot use import.meta outside a module" error on web.
// Zustand v5 ESM build (esm/middleware.mjs) uses import.meta.env which
// Metro web doesn't support. Force Metro to use the CJS builds instead.
const originalResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  // Redirect zustand ESM imports to CJS builds
  if (platform === 'web' && moduleName.startsWith('zustand')) {
    const parts = moduleName.split('/');
    // e.g. 'zustand' -> 'zustand/index.js', 'zustand/middleware' -> 'zustand/middleware.js'
    const subpath = parts.length > 1 ? parts.slice(1).join('/') : 'index';
    const cjsPath = path.resolve(
      __dirname,
      'node_modules',
      'zustand',
      `${subpath}.js`
    );
    return { type: 'sourceFile', filePath: cjsPath };
  }
  if (originalResolveRequest) {
    return originalResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
