module.exports = {
  presets: ['module:@react-native/babel-preset'],
  // Powers Reanimated 4 worklets (the game loop runs entirely on the UI thread).
  // Must stay last in the plugin list.
  plugins: ['react-native-worklets/plugin'],
};
