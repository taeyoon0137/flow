/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useContext } from "react";

import { usePreventRemove as useNativePreventRemove } from "@react-navigation/native";

import { NavigationHostContext } from "@/contexts";

/**
 * ### usePreventRemove
 *
 * Guards ordinary navigation, including resets requested by the app. The host can still
 * remove released routes and restart the application ([ACT-9], [ACT-10], [COMP-10]).
 *
 * @param preventRemove - Whether to intercept attempts to leave this screen.
 * @param callback - Receives the original action to dispatch if the user agrees to leave.
 */
export const usePreventRemove: typeof useNativePreventRemove = (preventRemove, callback) => {
  const host = useContext(NavigationHostContext);
  useNativePreventRemove(preventRemove, (event) => {
    if (!host?.resumeRemoval(event.data.action)) callback(event);
  });
};
