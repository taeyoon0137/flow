/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Alert } from "react-native";

import type { AlertButton } from "react-native";

/**
 * ### showMenu
 *
 * Opens a dismissible menu of up to three standard Android alert actions.
 *
 * @param title - Object being acted on.
 * @param actions - Available commands in display order.
 */
export function showMenu(title: string, actions: AlertButton[]) {
  Alert.alert(title, undefined, actions, { cancelable: true });
}
