/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type AppStack from "./AppStack";

/**
 * ### AppStackType
 *
 * The configured native stack, including ordinary routes and the Feature groups.
 */
export type AppStackType = typeof AppStack;

// Module augmentation
declare module "@react-navigation/native" {
  /**
   * ### RootNavigator
   *
   * Gives useNavigation the app's stack actions, screen options and routes.
   */
  interface RootNavigator extends AppStackType {}
}
