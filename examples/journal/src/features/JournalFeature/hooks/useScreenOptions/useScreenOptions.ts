/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useLayoutEffect } from "react";

import { useNavigation } from "@react-navigation/native";

import type { NativeStackNavigationOptions } from "@react-navigation/native-stack";

/**
 * ### useScreenOptions
 *
 * Applies the current screen options before the native header is painted.
 *
 * @param options - Native header options for this render.
 */
function useScreenOptions(options: NativeStackNavigationOptions) {
  const navigation = useNavigation();
  useLayoutEffect(() => navigation.setOptions(options), [navigation, options]);
}

export default useScreenOptions;
