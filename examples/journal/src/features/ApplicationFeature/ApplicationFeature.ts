/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createFeature } from "@taeyoon0137/flow-react-navigation";

import * as flows from "./flows";
import * as screens from "./screens";

/**
 * ### ApplicationFeature
 *
 * The public application entry point ([FLOW-18]).
 */
const ApplicationFeature = createFeature({ flows, screens });

export default ApplicationFeature;
