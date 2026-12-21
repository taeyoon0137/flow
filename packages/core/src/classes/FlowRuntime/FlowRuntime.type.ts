/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { ApplicationFlow } from "@/types";
import type { AnyFlow } from "../Execution";
import type { Failure } from "../Failures";

/**
 * ### FlowRuntimeInterface
 *
 * What a router binding uses of the runtime.
 */
export interface FlowRuntimeInterface {
  /**
   * ### rootFlow
   *
   * The ApplicationFlow Execution, or `null` before `start` and after disposal ([FLOW-18]).
   */
  readonly rootFlow: AnyFlow | null;

  /**
   * ### start
   *
   * Invokes the ApplicationFlow ([FLOW-18]).
   *
   * @param application - The Flow definition the application starts with.
   */
  start(application: ApplicationFlow): void;

  /**
   * ### dispose
   *
   * Releases the entire tree when its environment goes away ([FLOW-10]).
   */
  dispose(): void;

  /**
   * ### attachView
   *
   * A view now belongs to `flow` ([ACT-6]).
   *
   * @param flow - The execution the view belongs to.
   * @param key - The router's key for the view.
   */
  attachView(flow: AnyFlow, key: string): void;

  /**
   * ### detachView
   *
   * A view of `flow` is gone ([ACT-7]).
   *
   * @param flow - The execution the view belonged to.
   * @param key - The key the view was attached with.
   */
  detachView(flow: AnyFlow, key: string): void;
}

/**
 * ### FlowRuntimeOptions
 *
 * Options of `FlowRuntime`. The runtime keeps this object and reads the callbacks from it each time
 * it needs them, so a binding that changes them on the object is heard from then on.
 */
export interface FlowRuntimeOptions {
  /**
   * ### host
   *
   * The router binding that shows the views.
   */
  readonly host: ViewHost;

  /**
   * ### onApplicationTerminated
   *
   * Called once, with the failure, when the ApplicationFlow Execution emits a failure it does not
   * handle, which ends the application ([FLOW-19], [COMP-15]). By default an
   * `ApplicationTerminatedError` is thrown outside the runtime's call stack: the abnormal end of an
   * environment that cannot quit by itself.
   *
   * @param failure - The failure the ApplicationFlow Execution emitted.
   */
  readonly onApplicationTerminated?: (failure: Failure<unknown>) => void;

  /**
   * ### onError
   *
   * Called with an error thrown by a Flow's entry point or handler. That Flow Execution emits a
   * Crash with the error as its value ([FLOW-20]). Unhandled Successor Flow failures follow
   * [COMP-7]. Only a failure left unhandled by the ApplicationFlow ends the application ([COMP-15]).
   *
   * @param error - What the code threw or rejected with.
   * @param info - Where it was thrown.
   * @param info.flow - The `name` of the Flow whose code threw.
   */
  readonly onError?: (error: unknown, info: FlowErrorInfo) => void;
}

/**
 * ### ViewHost
 *
 * The boundary between the execution semantics and a router. The router binding attaches each
 * view to the Flow Execution it belongs to with `runtime.attachView`, and reports with
 * `runtime.detachView` every view that leaves, whether the user left it (back button, swipe,
 * dismissing gesture) or the router removed it. In return, the runtime asks the host to remove
 * views ([ACT-7]):
 */
export interface ViewHost {
  /**
   * ### onTerminate
   *
   * Releases execution-local resources once, after the children terminate ([ACT-10]).
   *
   * @param flow - The execution that ended, even if it owned no views.
   */
  onTerminate?(flow: AnyFlow): void;

  /**
   * ### releaseViews
   *
   * Removes the views attached to `flow` until now: it emitted a failure ([FLOW-13]), released its
   * Actions ([ACT-9]), or was released with the Flow Invocation that holds it ([ACT-10]). Remove
   * views synchronously. Failure handlers run after removal ([FLOW-13]). A completion handler
   * starts before the optional release ([ACT-9]).
   *
   * @param flow - The execution whose views to remove.
   */
  releaseViews(flow: AnyFlow): void;

  /**
   * ### reset
   *
   * Returns the router to its initial state: the Execution Tree was discarded by a Restart
   * ([COMP-10]), and the new ApplicationFlow Execution starts right after.
   */
  reset(): void;
}

/**
 * ### FlowErrorInfo
 *
 * Context for an error reported to the application.
 */
interface FlowErrorInfo {
  /**
   * ### flow
   *
   * The diagnostic name of the execution where the error originated.
   */
  readonly flow: string;
}
