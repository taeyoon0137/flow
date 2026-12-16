/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Flow } from "@taeyoon0137/flow-react-navigation";

import { ignoreCancellation } from "@/utils";

import * as screens from "./screens";

import { ComposeFlow } from "../ComposeFlow";
import { ReadFlow } from "../ReadFlow";

import { loadEntries } from "@/features/JournalFeature/stores";

/**
 * ### JournalFlow
 *
 * Loads the journal, opens its list and signals when the entries are ready.
 *
 * @remarks
 * Start here to let the user browse entries or choose to write a new one.
 *
 * @see {@link ComposeFlow} to open the editor directly.
 * @see {@link ReadFlow} to open an entry by ID.
 */
class JournalFlow extends Flow {
  /**
   * ### screens
   *
   * Screens that receive this execution through their props.
   */
  static readonly screens = screens;

  /**
   * ### run
   *
   * Restores the notebook, opens the library and signals readiness to the caller ([FLOW-12]).
   *
   * @returns A promise that settles after startup or an early cancellation.
   */
  protected async run() {
    await loadEntries();
    if (this.signal.aborted) return;
    this.navigation.reset({ index: 0, routes: [{ name: "Journal" }] });
    this.complete();
  }

  /**
   * ### compose
   *
   * Opens a new page, then returns to the journal when the editor or reader closes.
   *
   * @param onSaved - Reveals the new entry in the library after the first successful write.
   */
  readonly compose = this.action((_, onSaved: () => void) => {
    this.invoke(ComposeFlow, { onCompleted: onSaved, onFailed: [ignoreCancellation] });
  });

  /**
   * ### read
   *
   * Starts a reader for a list selection.
   *
   * @param id - ID of the saved entry selected in the library.
   */
  readonly read = this.action((_, id: string) => {
    this.invoke(ReadFlow, { input: { id }, onFailed: [ignoreCancellation] });
  });
}

export default JournalFlow;
