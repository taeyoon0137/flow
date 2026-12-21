/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * ### ExecutionStore
 *
 * The binding keeps a live entry context and immutable snapshots for React ([FLOW-15]).
 */
export interface ExecutionStore {
  /**
   * ### entry
   *
   * Entry context used by native links.
   */
  readonly entry: object;

  /**
   * ### getSnapshot
   *
   * @returns A stable snapshot until state changes, or null after termination.
   */
  readonly getSnapshot: () => object | null;

  /**
   * ### subscribe
   *
   * @param notify - Refreshes one screen of the execution.
   * @returns The corresponding unsubscribe function.
   */
  readonly subscribe: (notify: () => void) => () => void;

  /**
   * ### cleanup
   *
   * Releases resources returned by the entry point.
   */
  cleanup?: () => void;
}
