/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * ### LaunchScreenParams
 *
 * The launch screen waits for local storage and takes no route input.
 */
export type LaunchScreenParams = undefined;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  /**
   * ### ScreenParams
   *
   * The navigator opens this route before the first Flow runs.
   */
  interface ScreenParams {
    /**
     * ### Launch
     *
     * Parameters for the route exported as Launch.
     */
    Launch: LaunchScreenParams;
  }
}
