'use strict';

const path = require('path');

/** Settings shared by the extension bundle and the panel (webview) bundle. */
const common = {
  mode: 'none',
  devtool: 'nosources-source-map',
  resolve: { extensions: ['.ts', '.js'] },
  module: {
    rules: [{ test: /\.ts$/, exclude: /node_modules/, loader: 'ts-loader' }],
  },
};

const out = path.resolve(__dirname, 'dist');

module.exports = [
  {
    ...common,
    name: 'extension',
    target: 'node',
    entry: './src/extension.ts',
    output: { path: out, filename: 'extension.js', libraryTarget: 'commonjs2' },
    // `vscode` is provided by the editor at runtime.
    externals: { vscode: 'commonjs vscode' },
    infrastructureLogging: { level: 'log' },
  },
  {
    ...common,
    name: 'webview',
    target: 'web',
    entry: './src/webview/main.ts',
    output: { path: out, filename: 'webview.js' },
  },
];
