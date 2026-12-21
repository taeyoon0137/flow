/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { FlowContextOf } from "@taeyoon0137/flow-react-navigation";
import type * as flows from "./flows";

/**
 * ### ApplicationContext
 *
 * The root execution shared by startup, retry and native link handling.
 */
export type ApplicationContext = FlowContextOf<typeof flows.ApplicationFlow>;
