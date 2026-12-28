const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '..');

const config = getDefaultConfig(projectRoot);

// Allow Metro to resolve pure TS modules in ../shared
config.watchFolders = [path.resolve(workspaceRoot, 'shared')];

// Anchor resolution in mobile/node_modules
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules')];

const rootNodeModulesPattern = new RegExp(
  `^${path.resolve(workspaceRoot, 'node_modules').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[/\\\\].*$`
);
const existingBlockList = config.resolver.blockList;
config.resolver.blockList = Array.isArray(existingBlockList)
  ? [...existingBlockList, rootNodeModulesPattern]
  : existingBlockList
    ? [existingBlockList, rootNodeModulesPattern]
    : [rootNodeModulesPattern];

module.exports = config;
