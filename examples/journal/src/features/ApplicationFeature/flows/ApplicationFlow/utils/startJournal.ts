/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { openEntry } from "@/features/ApplicationFeature/utils";
import { JournalFeature } from "@/features/JournalFeature";

import type { ApplicationContext } from "@/features/ApplicationFeature";

/**
 * ### startJournal
 *
 * Opens the recovery route when the journal fails. The root stays live to handle retry ([COMP-13]).
 *
 * @param application - The root execution that starts the journal.
 */
export function startJournal(application: ApplicationContext) {
  const { navigation, prepare, setState } = application;
  prepare(JournalFeature.JournalFlow, {
    /**
     * ### onCompleted
     *
     * Opens a pending link only after the journal replaces the launch screen.
     */
    onCompleted: () => {
      const pending = application.state.pendingEntry;
      setState({ journalStatus: "ready" });
      if (pending) openEntry(application, pending);
    },
    onFailed: {
      Failure: () => {
        setState((state) => ({ ...state, journalStatus: "failed", retry: () => retryJournal(application) }));
        navigation.reset({ index: 0, routes: [{ name: "Recovery" }] });
      },
    },
  }).start();
}

/**
 * ### retryJournal
 *
 * Retries restoration in the same application so a pending link survives a failed read.
 * Only a failed load can be retried.
 *
 * @param application - The root execution that owns the startup policy.
 */
function retryJournal(application: ApplicationContext) {
  const { state, navigation } = application;
  if (state.journalStatus !== "failed") return;
  application.setState({ journalStatus: "loading", pendingEntry: state.pendingEntry });
  navigation.reset({ index: 0, routes: [{ name: "Launch" }] });
  startJournal(application);
}
