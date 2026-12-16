/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createNativeStackNavigator } from "@react-navigation/native-stack";

import * as features from "@/features";

/**
 * ### AppStack
 *
 * Composes the routes each Feature publishes and supplies shared native stack options.
 */
const AppStack = createNativeStackNavigator({
  initialRouteName: "Launch",
  screenOptions: { headerBackButtonDisplayMode: "minimal" },
  groups: features,
});

export default AppStack;
