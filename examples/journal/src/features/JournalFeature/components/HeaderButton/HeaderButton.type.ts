/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { ButtonProps } from "react-native";

/**
 * ### HeaderButtonProps
 *
 * The same label, action and disabled state on both platforms.
 */
export type HeaderButtonProps = Pick<ButtonProps, "title" | "onPress" | "disabled">;
