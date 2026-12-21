/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createFeature } from "@taeyoon0137/flow-react-navigation";

import * as flows from "./flows";

/**
 * ### JournalFeature
 *
 * Groups the Flows for browsing, reading, writing and editing journal entries.
 */
const JournalFeature = createFeature({ flows });

export default JournalFeature;
