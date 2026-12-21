/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createFlow } from "@taeyoon0137/flow-react-navigation";

import * as screens from "./screens";
import { startJournal } from "./utils";

import type { ApplicationState } from "./ApplicationFlow.type";

/**
 * ### ApplicationFlow
 *
 * Incoming URLs wait for local data and the journal's initial reset ([COMP-16]). The state is
 * created for each execution, so a restart discards pending links.
 */
const ApplicationFlow = createFlow(
  {
    screens,
    state: (): ApplicationState => ({ journalStatus: "loading" }),
  },
  /**
   * ### entry
   *
   * @param application - The root execution that restores the journal and handles incoming links.
   */
  (application) => {
    startJournal(application);
  },
);

export default ApplicationFlow;
