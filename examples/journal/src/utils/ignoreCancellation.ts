/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Failure } from "@taeyoon0137/flow-react-navigation";

/**
 * ### ignoreCancellation
 *
 * Closing an editor or reader returns to the caller. Other failures still propagate ([COMP-14]).
 */
export const ignoreCancellation = Failure.Cancelled.handle(() => {});
