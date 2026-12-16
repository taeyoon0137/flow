/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { LANGUAGES } from "../constants/index.ts";

/**
 * ### Language
 *
 * One of {@link LANGUAGES}.
 */
export type Language = (typeof LANGUAGES)[number];
