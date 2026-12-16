/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { StatusBar } from "react-native";

import { SafeAreaProvider } from "react-native-safe-area-context";

import { App } from "../App";

/**
 * ### AppContainer
 *
 * Provides safe area insets and status bar contrast for the default navigation appearance.
 *
 * @returns The device environment shared by the app.
 */
const AppContainer = () => (
  <SafeAreaProvider>
    <StatusBar barStyle="dark-content" />
    <App />
  </SafeAreaProvider>
);

export default AppContainer;
