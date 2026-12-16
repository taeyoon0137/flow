/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Failure } from "../Failure";

import type { CrashedInterface } from "./Crashed.type";

/**
 * ### Crashed
 *
 * A Crash: an unexpected error kept the Flow Execution from proceeding ([FLOW-20]). Every Flow
 * may emit it without listing it in its contract ([FLOW-7]). When a Flow's entry point or one of
 * its handlers throws, or its promise rejects, the runtime emits it for that Flow Execution with
 * the error as its value. Reach it as `Failure.Crashed`.
 *
 * @example
 * onFailed: [Failure.Crashed.handle((crash) => this.invoke(ErrorBoundaryFlow, { input: crash }))],
 */
class Crashed extends Failure<unknown> implements CrashedInterface {
  /**
   * ### code
   *
   * Names a Crash in logs and error messages.
   */
  readonly code = "Crashed";
}

// `Failure` declares the static member and this module defines it. `Failure` cannot import
// `Crashed` for its own initializer: the two modules would import each other, and the subclass
// needs its base class to exist first.
Object.defineProperty(Failure, "Crashed", { value: Crashed, enumerable: true });

export default Crashed;
