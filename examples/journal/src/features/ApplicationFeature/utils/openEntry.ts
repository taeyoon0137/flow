/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Failure } from "@taeyoon0137/flow-react-navigation";

import { JournalFeature } from "@/features/JournalFeature";

import type { ApplicationContext } from "@/features/ApplicationFeature";

/**
 * ### openEntry
 *
 * During startup only the latest requested destination is relevant.
 *
 * @param application - The root execution that owns the startup policy.
 * @param id - Entry ID parsed from a journal link.
 */
export function openEntry(application: ApplicationContext, id: string) {
  const { state, prepare } = application;
  if (state.journalStatus !== "ready") {
    application.setState({ ...state, pendingEntry: id });
    return;
  }
  prepare(JournalFeature.ReadFlow, { onFailed: { Cancelled: Failure.Cancelled.ignore } }).start({ id });
}
