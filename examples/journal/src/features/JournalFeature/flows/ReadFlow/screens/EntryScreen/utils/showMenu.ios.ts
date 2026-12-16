/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { ActionSheetIOS } from "react-native";

import type { AlertButton } from "react-native";

/**
 * ### showMenu
 *
 * Opens a native action sheet, keeping Cancel separate from destructive actions.
 *
 * @param title - Object being acted on.
 * @param actions - Available commands in display order.
 */
export function showMenu(title: string, actions: AlertButton[]) {
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      options: [...actions.map((item) => item.text ?? ""), "취소"],
      cancelButtonIndex: actions.length,
      destructiveButtonIndex: actions.findIndex((item) => item.style === "destructive"),
    },
    (index) => actions[index]?.onPress?.(),
  );
}
