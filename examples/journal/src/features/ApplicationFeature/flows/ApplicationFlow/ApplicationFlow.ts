/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Failure, Flow } from "@taeyoon0137/flow-react-navigation";

import { ignoreCancellation } from "@/utils";

import * as screens from "./screens";
import { handleLink } from "./utils";

import { JournalFeature } from "@/features/JournalFeature";

import type { JournalStatus } from "./ApplicationFlow.type";

/**
 * ### ApplicationFlow
 *
 * Incoming URLs wait for local data and the journal's initial reset ([COMP-16]).
 */
class ApplicationFlow extends Flow {
  /**
   * ### screens
   *
   * Screens that receive this execution through their props.
   */
  static readonly screens = screens;

  /**
   * ### handleLink
   *
   * Routes incoming journal URLs through the active application execution ([COMP-16]).
   */
  static readonly handleLink = handleLink;

  /**
   * ### journalStatus
   *
   * Gates incoming links and prevents repeated taps from starting concurrent restore attempts.
   */
  private journalStatus: JournalStatus = "loading";

  /**
   * ### pendingEntry
   *
   * The latest entry requested before the library became ready.
   */
  private pendingEntry?: string;

  /**
   * ### run
   *
   * Starts the journal while the initial route displays the loading indicator.
   */
  protected run() {
    this.startJournal();
  }

  /**
   * ### retry
   *
   * Retries restoration in the same application so a pending link survives a failed read.
   */
  readonly retry = this.action(() => {
    if (this.journalStatus !== "failed") return;
    this.journalStatus = "loading";
    this.navigation.reset({ index: 0, routes: [{ name: "Launch" }] });
    this.startJournal();
  });

  /**
   * ### openEntry
   *
   * During startup only the latest requested destination is relevant.
   *
   * @param id - Entry ID parsed from a journal link.
   */
  readonly openEntry = this.action((_, id: string) => {
    if (this.journalStatus !== "ready") {
      this.pendingEntry = id;
      return;
    }
    this.invoke(JournalFeature.ReadFlow, { input: { id }, onFailed: [ignoreCancellation] });
  });

  /**
   * ### startJournal
   *
   * Opens the recovery route when the journal fails. The root stays live to handle retry ([COMP-13]).
   */
  private startJournal() {
    this.invoke(JournalFeature.JournalFlow, {
      onCompleted: () => {
        this.journalStatus = "ready";
        const pending = this.pendingEntry;
        this.pendingEntry = undefined;
        if (pending) this.openEntry(pending);
      },
      onFailed: [
        Failure.handle(() => {
          this.journalStatus = "failed";
          this.navigation.reset({ index: 0, routes: [{ name: "Recovery" }] });
        }),
      ],
    });
  }
}

export default ApplicationFlow;
