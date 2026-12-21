/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { ComponentType } from "react";
import type { ExecutionStore } from "@/functions/flowContext.type";

/**
 * ### ConnectedFlowScreenProps
 *
 * The owner and screen selected by the router.
 */
export interface ConnectedFlowScreenProps {
  /**
   * ### component
   *
   * The original screen component.
   */
  readonly component: ComponentType<object>;

  /**
   * ### store
   *
   * The snapshot store of the verified route owner.
   */
  readonly store: ExecutionStore;

  /**
   * ### screenProps
   *
   * Props supplied by the navigator.
   */
  readonly screenProps: object;
}
