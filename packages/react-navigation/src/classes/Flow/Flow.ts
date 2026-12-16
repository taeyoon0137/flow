/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Flow as CoreFlow } from "@taeyoon0137/flow-core";

import { NavigationHost } from "../NavigationHost";

import type { JSXElementConstructor } from "react";
import type { FlowInterface, FlowNavigation } from "./Flow.type";

/**
 * ### Flow
 *
 * A Flow ([FLOW-1]) that moves between screens with react-navigation. Declare one class per
 * Flow; the class carries the contract ([FLOW-2]) and each instance is one execution
 * ([FLOW-9]), created when the class is invoked. Its fields are the Flow State ([FLOW-15]).
 *
 * `this.navigation` is the navigation of the whole application, bound to this execution: every
 * screen it opens belongs to this execution. A screen the user leaves is released ([ACT-7]), and
 * an execution left with nothing running, no screen, and no live Flow Invocation terminates
 * ([FLOW-10]). The ApplicationFlow is the Flow class passed as `application` to the component
 * `createFlowNavigation` returns ([FLOW-18]).
 *
 * For a Flow with screens, expose its screen barrel once as `static readonly screens`.
 * `Feature.from` uses its export names as routes and supplies the execution through `flow`.
 * Screens select their execution and route by export name with `FlowScreenProps`.
 *
 * @typeParam Input - The input the Flow takes ([FLOW-2]). `void`, the default, means it takes
 *   none, and callers omit it.
 * @typeParam Completed - The value its completions carry ([FLOW-2]). `void`, the default, means
 *   they carry none.
 * @example
 * import * as screens from "./screens";
 *
 * class FingerprintScanFlow extends Flow<{ reason: string }, Credential> {
 *   static readonly screens = screens;
 *   readonly name = "FingerprintScanFlow";
 *   readonly failures = [NotEnrolled, LockedOut];
 *
 *   protected run() {
 *     this.navigation.navigate("FingerprintScan", { reason: this.input.reason });
 *   }
 * }
 *
 * export default FingerprintScanFlow;
 */
abstract class Flow<Input = void, Completed = void>
  extends CoreFlow<Input, Completed>
  implements FlowInterface<Input, Completed>
{
  /**
   * ### screens
   *
   * The screen barrel registered by Feature.from. Omit it for a Flow without screens ([ACT-11]).
   * The concrete declaration preserves each route name, its params and its owner.
   *
   * @example
   * static readonly screens = screens;
   */
  declare static readonly screens?: Readonly<Record<string, JSXElementConstructor<never>>>;

  /**
   * ### navigation
   *
   * The application's navigation, bound to this execution: every route it opens belongs to it
   * ([ACT-1]), and it stops working once the execution has terminated.
   *
   * @returns The same navigation object on every read for this execution. A route change through it
   *   throws `ReleasedError` once the execution has terminated.
   * @throws FlowContractError when the Flow runs outside the component `createFlowNavigation`
   *   returns.
   */
  get navigation(): FlowNavigation {
    return NavigationHost.of(this).navigationFor(this);
  }
}

export default Flow;
