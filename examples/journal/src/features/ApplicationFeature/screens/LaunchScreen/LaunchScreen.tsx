/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { ActivityIndicator, View } from "react-native";

/**
 * ### LaunchScreen
 *
 * Keeps startup visible until the journal has restored local data.
 *
 * @returns A placeholder during local restoration.
 */
const LaunchScreen = () => {
  return (
    <View style={{ flex: 1, justifyContent: "center" }}>
      <ActivityIndicator accessibilityLabel="불러오는 중" />
    </View>
  );
};

LaunchScreen.options = { headerShown: false } as const;

export default LaunchScreen;
