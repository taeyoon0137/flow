/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type * as features from "@/features";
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

/**
 * ### Features
 *
 * The same barrel used by the stack's groups, before the navigator resolves its routes.
 */
type Features = typeof features;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  /**
   * ### FeatureList
   *
   * Registers every Feature and its Flow exports.
   */
  interface FeatureList extends Features {}
}
