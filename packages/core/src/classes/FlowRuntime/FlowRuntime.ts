/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { ApplicationTerminatedError, FlowContractError } from "../Errors";
import { Execution } from "../Execution";

import type { ApplicationFlow } from "@/types";
import type { AnyFlow } from "../Execution";
import type { Failure } from "../Failures";
import type { FlowRuntimeInterface, FlowRuntimeOptions } from "./FlowRuntime.type";

/**
 * ### FlowRuntime
 *
 * Runs the Flows of one application. A router binding creates it, attaches views to Flow
 * Executions, and removes the views the runtime releases. The rules of each execution live in
 * `Execution`; the runtime keeps what concerns the application as a whole: starting the
 * ApplicationFlow, Restart, the end of the application, and the router binding. Several
 * executions may be live at once and one may have several children; the runtime never designates
 * a current Flow ([COMP-12]).
 *
 * @example
 * const runtime = new FlowRuntime({ host });
 * runtime.start(ApplicationFlow);
 */
class FlowRuntime implements FlowRuntimeInterface {
  /**
   * ### of
   *
   * The runtime that created `flow`, for router bindings.
   *
   * @param flow - Any Flow Execution, live or terminated.
   * @returns The runtime `flow` belongs to.
   */
  static of(flow: AnyFlow): FlowRuntime {
    return Execution.runtimeOf(flow);
  }

  /**
   * ### #options
   *
   * The host, and where errors and the end of the application go.
   */
  readonly #options: FlowRuntimeOptions;

  /**
   * ### #application
   *
   * The Flow the application started with: the ApplicationFlow ([FLOW-18]).
   */
  #application: ApplicationFlow | null = null;

  /**
   * ### #rootFlow
   *
   * The ApplicationFlow Execution, root of the Execution Tree.
   */
  #rootFlow: AnyFlow | null = null;

  /**
   * ### #ended
   *
   * Whether the application has ended ([FLOW-19]).
   */
  #ended = false;

  /**
   * ### constructor
   *
   * Creates the runtime of one application; `start` then invokes its ApplicationFlow.
   *
   * @param options - The host that shows the views, and where errors and the end of the
   *   application go. The runtime keeps the object and reads the callbacks from it when needed.
   * @param options.host - The router binding that shows the views and removes them when asked.
   * @param options.onApplicationTerminated - Hears of the failure that ends the application.
   *   Omitted, an `ApplicationTerminatedError` is thrown outside the runtime's call stack.
   * @param options.onError - Hears of each error thrown by a Flow's code. Omitted, the errors are
   *   reported nowhere but in the Crashes they become.
   */
  constructor(options: FlowRuntimeOptions) {
    this.#options = options;
  }

  /**
   * ### rootFlow
   *
   * The ApplicationFlow Execution, root of the current Execution Tree ([FLOW-18]). A router
   * binding invokes through it the Flows the environment starts.
   *
   * @returns The ApplicationFlow Execution, or `null` before `start` and after disposal.
   */
  get rootFlow(): AnyFlow | null {
    return this.#rootFlow;
  }

  /**
   * ### start
   *
   * Invokes `application` without input, as the environment ([FLOW-18]). That Flow is the
   * ApplicationFlow from then on: the root of the Execution Tree, which no Flow may invoke.
   *
   * @param application - The Flow the application starts with.
   * @throws FlowContractError when called a second time, or with a value that is not a Flow.
   */
  start(application: ApplicationFlow): void {
    if (this.#ended || this.#application) {
      throw new FlowContractError("The application was started twice; it has one ApplicationFlow, started once.");
    }
    // Known before the root runs, so that its code cannot invoke it ([FLOW-18]).
    this.#application = application;
    try {
      this.#rootFlow = Execution.createRoot(this, application);
    } catch (error) {
      this.#application = null;
      throw error;
    }
    // Known before its code runs, so that the code can request a Restart ([COMP-10]).
    Execution.runEntryPoint(this.#rootFlow);
  }

  /**
   * ### dispose
   *
   * Releases the execution tree when its environment goes away ([FLOW-10]). No outcomes or
   * application failure notifications are delivered. Repeated disposal has no effect.
   */
  dispose(): void {
    const root = this.#rootFlow;
    this.#ended = true;
    this.#rootFlow = null;
    if (root) Execution.discard(root);
  }

  /**
   * ### attachView
   *
   * A view keyed `key` now belongs to `flow`: the user can see it or return to it, so the
   * execution stays live ([ACT-6]). Ignored once the execution has terminated.
   *
   * @param flow - The execution the view belongs to.
   * @param key - The router's key for the view, unique among the views of the application.
   */
  attachView(flow: AnyFlow, key: string): void {
    Execution.attachView(flow, key);
  }

  /**
   * ### detachView
   *
   * The view keyed `key` is gone: the user left it, or the router removed it ([ACT-7]). An
   * execution left with nothing that keeps it live terminates; one that never emitted an outcome
   * counts as cancelled ([FLOW-10], [FLOW-14]).
   *
   * @param flow - The execution the view belonged to.
   * @param key - The key the view was attached with. A key `flow` does not hold changes nothing.
   */
  detachView(flow: AnyFlow, key: string): void {
    Execution.detachView(flow, key);
  }

  /**
   * ### reportError
   *
   * Tells `onError` about an error thrown by the code of `flow` ([FLOW-20]).
   *
   * @param error - What the code threw or rejected with.
   * @param flow - The execution whose code threw, including a deferred operation in a router binding.
   */
  reportError(error: unknown, flow: AnyFlow): void {
    // Reporting must never interrupt the original failure or its cleanup ([FLOW-20]).
    try {
      const result: unknown = this.#options.onError?.(error, { flow: flow.name });
      if (result !== undefined) {
        Promise.resolve(result).catch((reportingError: unknown) => console.error(reportingError));
      }
    } catch (reportingError) {
      console.error(reportingError);
    }
  }

  // ---- What the Flows use. Marked internal, so it stays out of the package's types.

  /**
   * ### notifyTermination
   *
   * A binding's cleanup must never interrupt outcome delivery.
   *
   * @param flow - The execution that just ended.
   * @internal
   */
  notifyTermination(flow: AnyFlow): void {
    try {
      const result: unknown = this.#options.host.onTerminate?.(flow);
      if (result !== undefined) Promise.resolve(result).catch((error: unknown) => this.reportError(error, flow));
    } catch (error) {
      this.reportError(error, flow);
    }
  }

  /**
   * ### application
   *
   * The Flow the application started with, which no Flow may invoke ([FLOW-18]).
   *
   * @returns The ApplicationFlow, or `null` before `start`.
   * @internal
   */
  get application(): ApplicationFlow | null {
    return this.#application;
  }

  /**
   * ### restart
   *
   * [COMP-10] Discards the whole tree, delivering no outcome and running no handler in it, then
   * resets the host and starts a new ApplicationFlow Execution. The new tree is created after the
   * release, so the release cannot reach it, and becomes the current tree before its code runs, so
   * that a Restart its code requests discards it in turn.
   *
   * @internal
   */
  restart(): void {
    const previous = this.#rootFlow;
    const application = this.#application;
    // Only a live Flow Execution requests a Restart, so both are set; the check narrows the types.
    if (!previous || !application || this.#ended) return;
    Execution.discard(previous);
    // Host callbacks can synchronously dispose or replace the tree ([COMP-10]).
    if (this.#ended || this.#rootFlow !== previous) return;
    const next = Execution.createRoot(this, application);
    this.#rootFlow = next;
    this.#options.host.reset();
    if (this.#rootFlow === next) Execution.runEntryPoint(next);
  }

  /**
   * ### end
   *
   * [FLOW-19] The ApplicationFlow Execution emitted `failure` without handling it, so the
   * application ends, once ([COMP-15]). Without `onApplicationTerminated`, an
   * `ApplicationTerminatedError` is thrown outside the runtime's call stack, so the platform
   * reports it.
   *
   * @param failure - The failure the ApplicationFlow Execution emitted.
   * @throws ApplicationTerminatedError on the next task if the host provides no termination handler.
   * @internal
   */
  end(failure: Failure<unknown>): void {
    if (this.#ended) return;
    this.#ended = true;
    const onApplicationTerminated = this.#options.onApplicationTerminated;
    if (onApplicationTerminated) {
      onApplicationTerminated(failure);
      return;
    }
    setTimeout(() => {
      throw new ApplicationTerminatedError(failure);
    });
  }

  /**
   * ### releaseViews
   *
   * Asks the host to remove every view of `flow` ([FLOW-13], [ACT-9], [ACT-10]).
   *
   * @param flow - The execution whose views were released.
   * @internal
   */
  releaseViews(flow: AnyFlow): void {
    this.#options.host.releaseViews(flow);
  }
}

export default FlowRuntime;
