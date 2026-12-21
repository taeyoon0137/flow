/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { completionInfo, enterFlow, isCompletionInfo, isFlow } from "@/functions";

import { Invocation, resolveFailures } from "./classes";

import { FlowContractError, ReleasedError } from "../Errors";
import { Cancelled, Crashed } from "../Failures";

import type { ApplicationFlow, CompleteOptions, FlowDefinition, Handoff } from "@/types";
import type { Failure } from "../Failures";
import type { FlowRuntime } from "../FlowRuntime";
import type { CompletionInfo, InvocationHandle, InvocationHandlers, InvocationOptions, PreparedFlow } from "./classes";
import type { AnyFlow, CompletionReceiver, ExecutionInterface, FlowLinks } from "./Execution.type";

/**
 * ### Execution
 *
 * One Flow Execution ([FLOW-9]): the run of a Flow definition, created by the runtime whenever the
 * definition is invoked. The definition carries the contract ([FLOW-2]): the failures it emits
 * directly in `failures` and the Successor Flows it may hand off to in `successors`. The
 * execution is what the Flow's code receives; its state lives exactly as long as the execution
 * ([FLOW-15]).
 *
 * The ApplicationFlow is the definition the application starts with ([FLOW-18]). The runtime
 * makes that execution the root of the Execution Tree and keeps it live without Actions
 * ([FLOW-10]); it starts without input, and a failure it emits ends the application ([FLOW-19],
 * [COMP-15]).
 *
 * The rules of one execution are implemented here, in private members, so that the state they
 * change never leaves the class. One execution reaches the private members of another (its
 * caller, its parent, its children) because they are instances of the same class.
 *
 * @typeParam Input - Input passed at start.
 * @typeParam Completed - Value sent on completion.
 *
 * @example
 * const { complete, fail } = execution;
 */
class Execution<Input = unknown, Completed = unknown> implements ExecutionInterface<Input, Completed> {
  // ---- Public members: the contract and what a Flow does.

  /**
   * ### definition
   *
   * The Flow definition this execution runs ([FLOW-2]).
   */
  readonly definition: FlowDefinition;

  /**
   * ### name
   *
   * Names this Flow in error reports.
   */
  readonly name: string;

  /**
   * ### input
   *
   * The input the caller passed ([FLOW-2]).
   */
  readonly input: Input;

  // The state of this execution, private.

  /**
   * ### #runtime
   *
   * The runtime this execution belongs to.
   */
  readonly #runtime: FlowRuntime;

  /**
   * ### #links
   *
   * How this execution is attached to the Execution Tree ([COMP-11]).
   */
  readonly #links: FlowLinks;

  /**
   * ### #invocations
   *
   * The Flow Invocations this execution made that are still held ([ACT-4]).
   */
  readonly #invocations = new Set<Invocation>();

  /**
   * ### #children
   *
   * Executions whose tree parent is this one ([COMP-11]).
   */
  readonly #children = new Set<AnyFlow>();

  /**
   * ### #views
   *
   * The views attached to this execution, as the router binding reports them ([ACT-6]).
   */
  readonly #views = new Set<string>();

  /**
   * ### #terminated
   *
   * Whether the execution has terminated ([FLOW-10]).
   */
  #terminated = false;

  /**
   * ### #emitted
   *
   * Whether it emitted an outcome; one that never did counts as cancelled ([FLOW-14]).
   */
  #emitted = false;

  /**
   * ### #closed
   *
   * Whether it stopped processing outcomes: it emitted a failure ([FLOW-13]), or its tree is being
   * discarded by a Restart ([COMP-10]).
   */
  #closed = false;

  /**
   * ### #running
   *
   * Holds while synchronous code changes the tree or delivers an outcome ([COMP-2]).
   */
  #running = 0;

  /**
   * ### #work
   *
   * Entry points and outcome handlers that have not finished or been released ([COMP-2], [FLOW-10]).
   */
  readonly #work = new Set<symbol>();

  /**
   * ### constructor
   *
   * Executions are created by the runtime when their Flow is invoked ([FLOW-9]), never with `new`.
   *
   * @param runtime - The runtime the execution belongs to.
   * @param definition - The Flow definition it runs.
   * @param input - The input the caller passed; `undefined` when the Flow takes none.
   * @param links - How the execution is attached to the Execution Tree.
   */
  private constructor(runtime: FlowRuntime, definition: FlowDefinition, input: Input, links: FlowLinks) {
    this.#runtime = runtime;
    this.#links = links;
    this.definition = definition;
    this.name = definition.name;
    this.input = input;
    // Public methods keep `this` when destructured or passed on their own, as in `onPress={complete}`.
    this.complete = this.complete.bind(this);
    this.fail = this.fail.bind(this);
    this.restart = this.restart.bind(this);
    this.prepare = this.prepare.bind(this);
  }

  /**
   * ### complete
   *
   * @param value - Completion forwarded directly from another invocation ([COMP-2]).
   */
  complete(value: Completed): void;

  /**
   * ### complete
   *
   * Delivers a completion to the caller and applies the requested release or Handoff ([FLOW-6],
   * [FLOW-12]). A live execution may complete again later; completing releases nothing unless
   * `options.release` is set ([ACT-8], [ACT-9]).
   *
   * @typeParam Successor - Target inferred from the optional handoff.
   * @param value - The value the completion carries.
   * @param options - How the completion is made. Omitted, it hands off to nothing and releases
   *   nothing.
   * @param options.release - `true` releases every Action of the execution right after the
   *   completion is delivered.
   * @param options.handoff - The Successor Flow to hand off to (`to`), its input (`input`), and
   *   whether it receives the caller's completion handler (`forwardCompletion`).
   * @throws FlowContractError when `options.handoff` targets a Flow that `successors` does not list
   *   ([COMP-8]), or when this is the ApplicationFlow and hands off ([COMP-20]).
   * @throws ReleasedError once this execution has terminated.
   */
  complete<Successor extends FlowDefinition = never>(
    value: Completed,
    options?: CompleteOptions<Completed, Successor>,
  ): void;
  complete<Successor extends FlowDefinition = never>(
    value: Completed,
    options: CompleteOptions<Completed, Successor> = {},
  ): void {
    this.#act(() => this.#complete(value, options as CompleteOptions<unknown, FlowDefinition>));
  }

  /**
   * ### fail
   *
   * Emits a failure whose class `failures` lists ([FLOW-7]), or one of the predefined ones,
   * `Failure.Cancelled` and `Failure.Crashed` ([FLOW-8], [FLOW-20]). Every Action of the execution
   * is released first, so it terminates and runs no further handler ([FLOW-13]).
   *
   * @param failure - The failure to emit.
   * @throws FlowContractError when `failures` does not list the failure's class ([FLOW-5]).
   * @throws ReleasedError once this execution has terminated.
   */
  fail(failure: Failure<unknown>): void {
    this.#act(() => {
      // A Flow emits directly only the failures its contract lists, and the predefined ones
      // ([FLOW-5], [FLOW-7]).
      const listed =
        failure instanceof Cancelled ||
        failure instanceof Crashed ||
        Object.values(this.definition.failures ?? {}).some((type) => failure instanceof type);
      if (!listed) {
        throw new FlowContractError(`${this.name} emitted ${failure.code}, which its failures do not list.`);
      }
      this.#emitFailure(failure);
    });
  }

  /**
   * ### restart
   *
   * Requests a Restart ([COMP-10]): the environment discards the whole Execution Tree and invokes
   * the ApplicationFlow again. The discarded tree delivers no outcome and runs no handler.
   *
   * @throws ReleasedError once this execution has terminated.
   */
  restart(): void {
    this.#act(() => this.#runtime.restart());
  }

  /**
   * ### prepare
   *
   * Prepares an invocation of another Flow ([COMP-1], [COMP-4]) without starting it.
   *
   * @typeParam Target - The Flow definition to invoke; its contract types the input and handlers.
   * @param target - The Flow definition to invoke; it must not be the ApplicationFlow.
   * @param defaults - Handlers shared by calls unless overridden.
   * @returns The prepared Flow; its `start` makes the Flow Invocation, and the new execution
   *   ([FLOW-9]) becomes a child of this one ([COMP-11]). `start` returns the handle of the Flow
   *   Invocation, or `undefined` once this execution has terminated.
   * @throws FlowContractError from `start` when `target` is not a Flow, or is the ApplicationFlow
   *   ([FLOW-18]).
   */
  prepare<Target extends FlowDefinition>(
    target: Target,
    defaults?: InvocationOptions<NoInfer<Target>>,
  ): PreparedFlow<Target> {
    const inherited = resolveFailures(target, defaults?.onFailed);
    const onCompleted = defaults?.onCompleted;
    /**
     * ### start
     *
     * @param input - Value for the new execution.
     * @param options - Handlers taking precedence for this call alone.
     * @returns The release handle or undefined for an expired caller.
     */
    const start = (input?: unknown, options?: InvocationOptions<Target>): InvocationHandle | undefined => {
      if (!this.#canReceive) return undefined;
      const overrides = isCompletionInfo(options) ? undefined : options;
      const local = resolveFailures(target, overrides?.onFailed);
      const { release } = this.#invoke(target, input, {
        onCompleted: (overrides?.onCompleted ?? onCompleted) as CompletionReceiver | undefined,
        onFailed: [...local, ...inherited],
      });
      return { release };
    };
    return { start };
  }

  // ---- What the runtime and Invocation use. Marked internal, so it stays out of the package's types.

  /**
   * ### createRoot
   *
   * Creates the root of a new Execution Tree: the ApplicationFlow, without input ([FLOW-18]). Its
   * entry point does not run yet, so that the runtime knows the root before the root's code can
   * request a Restart ([COMP-10]); `runEntryPoint` runs it.
   *
   * @param runtime - The runtime the new tree belongs to.
   * @param application - The Flow definition the application starts with.
   * @returns The ApplicationFlow Execution, whose entry point has not run.
   * @throws FlowContractError when `application` is not a Flow.
   * @internal
   */
  static createRoot(runtime: FlowRuntime, application: ApplicationFlow): AnyFlow {
    // Typed as a Flow, but the environment may still pass any value at runtime.
    const candidate: unknown = application;
    if (!isFlow(candidate)) {
      throw new FlowContractError(`The application was started with ${nameOf(candidate)}, which is not a Flow.`);
    }
    return Execution.#create(runtime, application, undefined, {
      parent: null,
      origin: null,
      successor: false,
      completionReceiver: undefined,
    });
  }

  /**
   * ### runEntryPoint
   *
   * Runs the single entry point of a newly created execution ([FLOW-4]).
   *
   * @param flow - The new execution, skipped if it has already been released.
   * @internal
   */
  static runEntryPoint(flow: AnyFlow): void {
    if (!flow.#canReceive) return;
    flow.#run(() => enterFlow(flow.definition, flow));
  }

  /**
   * ### discard
   *
   * Discards the tree rooted at `root` for a Restart: no execution of it processes outcomes any
   * more, and every one of them is released ([COMP-10]).
   *
   * @param root - The ApplicationFlow Execution of the tree to discard.
   * @internal
   */
  static discard(root: AnyFlow): void {
    root.#closeTree();
    root.#release();
  }

  /**
   * ### attachView
   *
   * Attaches the view keyed `key` to `flow`, unless it no longer receives outcomes ([ACT-6]).
   *
   * @param flow - The execution the view belongs to.
   * @param key - The router's key for the view, unique among the views of the application.
   * @internal
   */
  static attachView(flow: AnyFlow, key: string): void {
    if (flow.#canReceive) flow.#views.add(key);
  }

  /**
   * ### detachView
   *
   * Detaches the view keyed `key` from `flow` and judges Termination ([ACT-7], [FLOW-10]).
   *
   * @param flow - The execution the view belonged to.
   * @param key - The key the view was attached with. A key `flow` does not hold changes nothing.
   * @internal
   */
  static detachView(flow: AnyFlow, key: string): void {
    if (flow.#views.delete(key)) flow.#settle();
  }

  /**
   * ### runtimeOf
   *
   * The runtime that created `flow`.
   *
   * @param flow - Any Flow Execution, live or terminated.
   * @returns The runtime `flow` belongs to.
   * @throws FlowContractError when called before the execution is registered.
   * @internal
   */
  static runtimeOf(flow: AnyFlow): FlowRuntime {
    return flow.#runtime;
  }

  // ---- Running the code of this execution: its entry point and its handlers.

  /**
   * ### #act
   *
   * Runs `work` on behalf of this Flow, only while it can still act.
   *
   * @typeParam Result - What `work` returns.
   * @param work - The public method's work, run at once.
   * @returns What `work` returned.
   * @throws ReleasedError once the execution has terminated or stopped processing outcomes.
   */
  #act<Result>(work: () => Result): Result {
    if (!this.#canReceive) {
      throw new ReleasedError(`${this.name} has terminated; it can no longer act.`);
    }
    return work();
  }

  /**
   * ### #run
   *
   * An entry point or outcome handler keeps its owner live until it returns or its
   * promise settles ([COMP-2], [FLOW-10]). A release invalidates only existing calls.
   *
   * @param handler - Code whose errors become a Crash while it is live ([FLOW-20]).
   */
  #run(handler: () => unknown): void {
    if (!this.#canReceive) return;
    const call = Symbol();
    this.#work.add(call);

    /**
     * ### finish
     *
     * Ignore late results from calls released by a completion or a restart.
     */
    const finish = () => {
      if (this.#work.delete(call)) this.#settle();
    };

    /**
     * ### reject
     *
     * @param error - The exception or promise rejection from this call.
     */
    const reject = (error: unknown) => {
      if (!this.#work.has(call)) return;
      try {
        this.#crash(error);
      } finally {
        finish();
      }
    };

    // A synchronous handler may release its Actions and start another before returning.
    this.#hold(() => {
      try {
        const result = handler();
        if (isPromiseLike(result)) void Promise.resolve(result).then(finish, reject);
        else finish();
      } catch (error) {
        reject(error);
      }
    });
    this.#settle();
  }

  /**
   * ### #crash
   *
   * An error thrown by the code of a live execution stops it: the execution emits a Crash with the
   * error as its value ([FLOW-20]), and `onError` hears of the error. The error is not thrown
   * again. The delivery rules for failures apply ([COMP-7], [COMP-14], [COMP-15]).
   * Late errors from code that outlived its execution are ignored.
   *
   * @param error - What the code threw or rejected with; it becomes the value of the Crash.
   */
  #crash(error: unknown): void {
    if (error instanceof ReleasedError || !this.#canReceive) return;
    this.#runtime.reportError(error, this);
    this.#emitFailure(new Crashed(error));
  }

  /**
   * ### #hold
   *
   * Keeps this execution from terminating while `work` runs ([COMP-2]).
   *
   * @param work - Code that may release Actions or deliver outcomes, run at once.
   */
  #hold(work: () => void): void {
    this.#running += 1;
    try {
      work();
    } finally {
      this.#running -= 1;
    }
  }

  // ---- Emitting outcomes and delivering them to their receivers.

  /**
   * ### #complete
   *
   * Registers the Successor Flow before notifying the receiver ([COMP-9]). Its entry point
   * runs after delivery and optional release, so its outcomes cannot overtake this one ([COMP-5]).
   *
   * @param value - The value the completion carries.
   * @param options - How the completion is made, as `complete` received it.
   * @param options.release - `true` releases every Action after the delivery.
   * @param options.handoff - The Handoff registered before delivery. Omitted, there is none.
   */
  #complete(value: unknown, options: CompleteOptions<unknown, FlowDefinition>): void {
    const handoff = options.handoff;
    if (handoff) this.#assertHandoff(handoff);
    const successor = handoff ? this.#handoff(handoff) : undefined;
    this.#emitted = true;
    this.#hold(() => {
      this.#deliverCompletion(value, successor ? completionInfo.handedOff : completionInfo.completed);
      if (options.release && this.#canReceive) this.#releaseActions();
      // The receiver may have released the invocation or restarted the tree ([COMP-10]).
      if (successor) Execution.runEntryPoint(successor);
    });
    this.#settle();
  }

  /**
   * ### #emitFailure
   *
   * Emits a failure: releases every Action, terminates, then delivers it ([FLOW-13]). A failure
   * of the ApplicationFlow ends the application ([FLOW-10], [FLOW-19]).
   *
   * @param failure - The failure to emit: one the Flow emits itself, a Crash, or one bubbling up.
   */
  #emitFailure(failure: Failure<unknown>): void {
    if (!this.#canReceive) return;
    this.#closed = true;
    this.#emitted = true;
    this.#releaseActions();
    this.#terminate(failure);
    if (this.#isRoot) this.#runtime.end(failure);
  }

  /**
   * ### #deliverCompletion
   *
   * Delivers a completion to its receiver, a handler of the caller or one handed on ([COMP-4],
   * [COMP-6]).
   *
   * @typeParam Successor - Target inferred from the optional handoff.
   * @param value - The value the completion carries.
   * @param info - What the receiver learns about the completion ([COMP-9]).
   */
  #deliverCompletion(value: unknown, info: CompletionInfo): void {
    const { origin, completionReceiver } = this.#links;
    if (!origin || !completionReceiver) return;
    origin.caller.#run(() => completionReceiver(value, info));
  }

  /**
   * ### #deliverFailure
   *
   * Delivers a failure to the caller of this execution's Flow Invocation, which looks only at the
   * handlers of that Flow Invocation ([COMP-13], [COMP-7]). Unmatched failures of the invoked
   * execution bubble ([COMP-14]) after the default handler for cleanup Cancellations.
   * An unmatched failure of a Successor Flow stops there, unless the
   * caller is the ApplicationFlow ([COMP-15]). Bubbling happens inside the delivery, so the caller
   * is judged only after it ([FLOW-10], [COMP-2]).
   *
   * @param failure - The failure this execution emitted.
   */
  #deliverFailure(failure: Failure<unknown>): void {
    const origin = this.#links.origin;
    if (!origin) return;
    const caller = origin.caller;
    const bubbles = !this.#links.successor || caller.#isRoot;
    caller.#run(() => {
      const handlers = origin.handlers.onFailed ?? [];
      // The first match in the order of the array runs, and only it ([COMP-3]).
      const handler = handlers.find((candidate) => failure instanceof candidate.type);
      if (handler) return handler.handle(failure);
      // The default handler covers only cancellations caused by the caller's own cleanup.
      if (origin.releasedOnCompletion && failure instanceof Cancelled) return;
      if (bubbles) caller.#bubble(failure);
    });
  }

  /**
   * ### #bubble
   *
   * Emits a failure received without a handler as this execution's own, unchanged ([COMP-14]).
   *
   * @param failure - The failure an invoked execution emitted and no handler matched.
   */
  #bubble(failure: Failure<unknown>): void {
    this.#emitFailure(failure);
  }

  // ---- Invocation and Handoff: creating the executions this one leads to.

  /**
   * ### #invoke
   *
   * The target becomes a child of this execution ([COMP-4], [COMP-11]).
   *
   * @param flowDefinition - The Flow to invoke.
   * @param input - The input for the new execution; `undefined` when the Flow takes none.
   * @param handlers - The handlers of the new Flow Invocation.
   * @param handlers.onCompleted - Receives the completions; omitted, they have no receiver.
   * @param handlers.onFailed - Ordered handlers run before the default rules for unhandled failures.
   * @returns The new Flow Invocation, already holding the running execution.
   */
  #invoke(flowDefinition: FlowDefinition, input: unknown, handlers: InvocationHandlers<unknown>): Invocation {
    this.#assertInvocable(flowDefinition);
    const invocation = new Invocation(this, handlers, Execution.#releaseInvocation);
    const flow = Execution.#create(this.#runtime, flowDefinition, input, {
      parent: this,
      origin: invocation,
      successor: false,
      completionReceiver: handlers.onCompleted?.bind(handlers),
    });
    this.#invocations.add(invocation);
    Execution.runEntryPoint(flow);
    return invocation;
  }

  /**
   * ### #handoff
   *
   * The Successor Flow shares this execution's parent ([COMP-11]) and belongs to the same Flow
   * Invocation, which stays live while it runs ([ACT-6]). It receives this execution's completion
   * receiver only when it is handed on ([COMP-6], [COMP-21]). The Handoff ends as soon as the
   * Successor Flow exists, so it leaves no Action behind.
   *
   * @param handoff - The Handoff, already checked by `#assertHandoff`.
   * @param handoff.to - The Successor Flow to create.
   * @param handoff.input - Its input; `undefined` when it takes none.
   * @param handoff.forwardCompletion - `true` or a converting function hands on this execution's
   *   completion receiver. Without it the Successor Flow's completions have no receiver.
   * @returns The registered successor whose entry point has yet to run.
   * @throws FlowContractError if the execution has no parent invocation.
   */
  #handoff(handoff: Handoff<unknown, FlowDefinition>): AnyFlow {
    const { parent, origin, completionReceiver } = this.#links;
    // `#assertHandoff` has already rejected the ApplicationFlow, the only execution without them.
    if (!parent || !origin) throw new FlowContractError(`${this.name} cannot hand off without a parent.`);
    return Execution.#create(this.#runtime, handoff.to, handoff.input, {
      parent,
      origin,
      successor: true,
      completionReceiver: handOn(completionReceiver, handoff.forwardCompletion),
    });
  }

  /**
   * ### #assertHandoff
   *
   * Rejects a Handoff the contract does not allow ([COMP-8]) and any Handoff by the
   * ApplicationFlow ([COMP-20]).
   *
   * @param handoff - The Handoff `complete` was asked to make.
   * @param handoff.to - The Successor Flow, checked against `successors`.
   * @param handoff.input - Its input; not checked here.
   * @param handoff.forwardCompletion - Whether the completion handler is handed on; not checked
   *   here.
   * @throws FlowContractError when this is the ApplicationFlow, or when `successors` does not list
   *   `handoff.to`, or when `handoff.to` cannot be invoked.
   */
  #assertHandoff(handoff: Handoff<unknown, FlowDefinition>): void {
    if (this.#isRoot) {
      throw new FlowContractError(`${this.name} is the ApplicationFlow; it cannot hand off.`);
    }
    this.#assertInvocable(handoff.to);
    if (!this.definition.successors?.includes(handoff.to)) {
      throw new FlowContractError(
        `${this.name} handed off to ${nameOf(handoff.to)}, which its successors do not list.`,
      );
    }
  }

  /**
   * ### #assertInvocable
   *
   * Flows invoke only Flows, and never the ApplicationFlow, which only the environment invokes
   * ([FLOW-18]).
   *
   * @param definition - The Flow a Flow is about to invoke or hand off to.
   * @throws FlowContractError when `definition` is not a Flow, or when it is the ApplicationFlow.
   */
  #assertInvocable(definition: FlowDefinition): void {
    // Typed as a Flow, but a caller may still pass any value at runtime.
    const candidate: unknown = definition;
    if (!isFlow(candidate)) {
      throw new FlowContractError(`${this.name} invoked ${nameOf(candidate)}, which is not a Flow.`);
    }
    if (definition === this.#runtime.application) {
      throw new FlowContractError(
        `${this.name} invoked ${nameOf(definition)}, the ApplicationFlow; only the environment invokes it.`,
      );
    }
  }

  /**
   * ### #create
   *
   * Creates one execution of `definition` ([FLOW-9]) without running its entry point.
   *
   * @param runtime - The runtime the execution belongs to.
   * @param definition - The Flow to create an execution of.
   * @param input - The input for the execution; `undefined` when it takes none.
   * @param links - How the execution is attached to the Execution Tree.
   * @param links.parent - Its tree parent; `null` only for the ApplicationFlow.
   * @param links.origin - The Flow Invocation it belongs to, which records it; `null` only for the
   *   ApplicationFlow.
   * @param links.completionReceiver - Where its completions go; `undefined` when they have no
   *   receiver.
   * @returns The new execution, recorded by its Flow Invocation.
   */
  static #create(runtime: FlowRuntime, definition: FlowDefinition, input: unknown, links: FlowLinks): AnyFlow {
    const flow = new Execution(runtime, definition, input, links);
    if (links.parent) links.parent.#children.add(flow);
    links.origin?.flows.add(flow);
    return flow;
  }

  // ---- Termination and release.

  /**
   * ### #isRoot
   *
   * Whether this execution is the root of the Execution Tree: the ApplicationFlow ([FLOW-18]).
   *
   * @returns `true` for the ApplicationFlow Execution, which belongs to no Flow Invocation.
   */
  get #isRoot(): boolean {
    return this.#links.origin === null;
  }

  /**
   * ### #canReceive
   *
   * Whether this execution still acts and receives outcomes: it has neither terminated nor
   * stopped processing outcomes ([FLOW-13], [COMP-10]).
   *
   * @returns `false` once it has terminated, emitted a failure, or been discarded by a Restart.
   */
  get #canReceive(): boolean {
    return !this.#terminated && !this.#closed;
  }

  /**
   * ### #holdsAction
   *
   * Whether work, a view or a Flow Invocation keeps this execution live ([ACT-6]).
   *
   * @returns `true` while the execution has at least one live Action.
   */
  get #holdsAction(): boolean {
    if (this.#work.size > 0 || this.#views.size > 0) return true;
    for (const invocation of this.#invocations) if (invocation.live) return true;
    return false;
  }

  /**
   * ### #settle
   *
   * Terminates this execution if no code of it is running and nothing else keeps it live. The
   * ApplicationFlow Execution stays live without Actions ([FLOW-10]).
   */
  #settle(): void {
    if (!this.#canReceive || this.#isRoot || this.#running > 0 || this.#holdsAction) return;
    this.#terminate();
  }

  /**
   * ### #releaseInvocation
   *
   * Releases every Flow Execution of `invocation`, then judges its caller ([ACT-7], [ACT-10]).
   *
   * @param invocation - The Flow Invocation its caller let go of.
   * @internal
   */
  static #releaseInvocation(invocation: Invocation): void {
    const caller = invocation.caller;
    caller.#invocations.delete(invocation);
    caller.#hold(() => {
      for (const flow of invocation.flows) flow.#release();
    });
    caller.#settle();
  }

  /**
   * ### #release
   *
   * Releases every Action of this execution and terminates it right away, even if its code is
   * still awaiting something; that code finds the execution gone ([ACT-10]).
   */
  #release(): void {
    if (this.#terminated) return;
    this.#closed = true;
    this.#releaseActions();
    this.#terminate();
  }

  /**
   * ### #releaseActions
   *
   * Releases existing work, views and invocations as one operation ([ACT-7], [ACT-9]).
   * Actions started by an explicit child Cancellation handler belong to the next step.
   */
  #releaseActions(): void {
    this.#hold(() => {
      this.#work.clear();
      const calls = [...this.#invocations];
      if (this.#views.size > 0) {
        this.#views.clear();
        this.#runtime.releaseViews(this);
      }
      for (const invocation of calls) {
        invocation.releasedOnCompletion = this.#canReceive;
        invocation.release();
      }
    });
  }

  /**
   * ### #terminate
   *
   * Terminates this execution, children first ([ACT-10]), and delivers its last outcome:
   * `failure` when it ends by emitting one ([FLOW-13]), Cancellation when it never emitted any
   * ([FLOW-14]). The caller is judged afterwards.
   *
   * @param failure - The failure this execution emitted. Omitted when it ends for any other reason;
   *   then a Cancellation is delivered if it never emitted an outcome.
   */
  #terminate(failure?: Failure<unknown>): void {
    if (this.#terminated) return;
    for (const child of [...this.#children]) child.#release();
    this.#terminated = true;
    if (this.#links.parent) this.#links.parent.#children.delete(this);
    const origin = this.#links.origin;
    if (!origin) {
      this.#runtime.notifyTermination(this);
      return;
    }
    const caller = origin.caller;
    // Host callbacks can synchronously remove the caller's last view before delivery ([COMP-2]).
    caller.#hold(() => {
      origin.flows.delete(this);
      this.#runtime.notifyTermination(this);
      if (failure) {
        this.#deliverFailure(failure);
      } else if (!this.#emitted) {
        this.#emitted = true;
        this.#deliverFailure(new Cancelled());
      }
      if (!origin.live) caller.#invocations.delete(origin);
    });
    caller.#settle();
  }

  /**
   * ### #closeTree
   *
   * Stops every execution of the tree rooted here from processing outcomes ([COMP-10]).
   */
  #closeTree(): void {
    this.#closed = true;
    for (const child of this.#children) child.#closeTree();
  }
}

/**
 * ### isPromiseLike
 *
 * A promise returned from another JavaScript realm has a different constructor.
 * Its work still keeps the execution live until settlement ([FLOW-10]).
 *
 * @param value - The result of an entry point or outcome handler.
 * @returns Whether the result can settle asynchronously.
 */
function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return (
    value !== null &&
    (typeof value === "object" || typeof value === "function") &&
    "then" in value &&
    typeof value.then === "function"
  );
}

/**
 * ### handOn
 *
 * The completion receiver a Successor Flow gets: the one handed on, converted when asked
 * ([COMP-6]), or none ([COMP-21]).
 *
 * @param receiver - The completion receiver of the execution that hands off; `undefined` when it
 *   has none.
 * @param forwardCompletion - The Handoff's choice: `true` hands `receiver` on as it is, a function
 *   converts each completion before `receiver` gets it, and `undefined` hands nothing on.
 * @returns The Successor Flow's completion receiver, or `undefined` when it has none.
 */
function handOn(
  receiver: CompletionReceiver | undefined,
  forwardCompletion: Handoff<unknown, FlowDefinition>["forwardCompletion"],
): CompletionReceiver | undefined {
  if (!receiver || forwardCompletion === undefined) return undefined;
  if (forwardCompletion === true) return receiver;
  return (value, info) => receiver(forwardCompletion(value), info);
}

/**
 * ### nameOf
 *
 * The name of a Flow, for error messages, though the value may be anything at runtime.
 *
 * @param value - The value to name.
 * @returns Its `name` when it has a non-empty string one, otherwise "a value".
 */
function nameOf(value: unknown): string {
  if (value !== null && (typeof value === "object" || typeof value === "function") && "name" in value) {
    const name = value.name;
    if (typeof name === "string" && name) return name;
  }
  return "a value";
}

export default Execution;
