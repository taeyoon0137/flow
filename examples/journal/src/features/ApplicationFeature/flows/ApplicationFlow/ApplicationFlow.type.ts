/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * ### JournalStatus
 *
 * A link can open immediately once the journal is ready. Only a failed load can be retried.
 */
export type JournalStatus = "loading" | "ready" | "failed";

/**
 * ### ApplicationState
 *
 * Created for each application execution. Links wait here until the journal is ready ([COMP-16]).
 */
export interface ApplicationState {
  /**
   * ### journalStatus
   *
   * Gates incoming links and prevents repeated taps from starting concurrent restore attempts.
   */
  readonly journalStatus: JournalStatus;

  /**
   * ### pendingEntry
   *
   * The latest entry requested before the journal became ready.
   */
  readonly pendingEntry?: string;

  /**
   * ### retry
   *
   * Starts another restore attempt while keeping the latest pending URL.
   */
  readonly retry?: () => void;
}
