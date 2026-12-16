/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createContext } from "react";

import type { NavigationHost } from "@/classes";

/**
 * ### NavigationHostContext
 *
 * The nearest connected host, shared by ownership checks and removal guards.
 */
export const NavigationHostContext = createContext<NavigationHost | null>(null);
