/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Invocation } from "./classes";

import { FlowContractError, ReleasedError } from "../Errors";
import { Cancelled, Crashed } from "../Failures";

import type { Failure, FailureClass } from "../Failures";
import type { FlowRuntime } from "../FlowRuntime";
import type { CompletionInfo, InvocationHandle, InvocationHandlers } from "./classes";
import type {
  AnyFlow,
  CompleteOptions,
  CompletionReceiver,
  FlowClass,
  FlowInit,
  FlowInterface,
  FlowLinks,
  flowClass,
  HandlerResult,
  Handoff,
  InvocationArgs,
  InvocationOptions,
} from "./Flow.type";

/**
 * ### Flow
 *
 * A Flow: the smallest unit of function, with a single purpose ([FLOW-1]). Declare one class per
 * Flow; each instance is one Flow Execution ([FLOW-9]), created by the runtime whenever the class
 * is invoked. The class carries the contract ([FLOW-2]): the input and completion types as type
 * arguments, the failures it emits directly in `failures`, and the Successor Flows it may hand off
 * to in `successors`. The fields of the class are the Flow State ([FLOW-15]): they live exactly as
 * long as the execution.
 *
 * The ApplicationFlow is not a kind of class: it is the Flow class the application starts with
 * ([FLOW-18]). The runtime makes that execution the root of the Execution Tree and keeps it live
 * without Actions ([FLOW-10]); it starts without input, and a failure it emits ends the
 * application ([FLOW-19], [COMP-15]).
 *
 * The rules of one execution are implemented here, in private members, so that the state they
 * change never leaves the class. One execution reaches the private members of another (its
 * caller, its parent, its children) because they are instances of the same class.
 *
 * @typeParam Input - The input the Flow takes ([FLOW-2]). `void`, the default, means it takes
 *   none, and callers omit it.
 * @typeParam Completed - The value its completions carry ([FLOW-2]). `void`, the default, means
 *   they carry none.
 * @example
 * class SessionCheckFlow extends Flow<void, Session> {
 *   readonly name = "SessionCheckFlow";
 *   readonly failures = [SessionExpired];
 *
 *   protected async run() {
 *     const session = await fetchSession({ signal: this.signal });
 *     if (session) this.complete(session);
 *     else this.fail(new SessionExpired());
 *   }
 * }
 *
 * export default SessionCheckFlow;
 */
abstract class Flow<Input = void, Completed = void> implements FlowInterface<Input, Completed> {
  /**
   * ### [flowClass]
   *
   * Identifies Flow classes to TypeScript without adding a runtime field ([FLOW-2]).
   */
  declare static readonly [flowClass]: true;

  /**
   * ### #pending
   *
   * The record a Flow under construction takes, set only by `#create`.
   */
  static #pending: FlowInit | null = null;

  /**
   * ### #initializationFailure
   *
   * A failed initializer is reported once the execution has a caller, just like a failed entry point ([FLOW-20]).
   */
  #initializationFailure?: Crashed;

  /**
   * ### #constructing
   *
   * The runtime must register an execution before it can emit an outcome or start an Action ([FLOW-4]).
   */
  #constructing = true;

  // ---- Public members: the contract and what a Flow does.

  /**
   * ### name
   *
   * Names this Flow in error reports. Override it for a stable label across minified builds.
   */
  readonly name: string = this.constructor.name;

  /**
   * ### input
   *
   * The input the caller passed ([FLOW-2]).
   */
  readonly input: Input;

  /**
   * ### failures
   *
   * The failure classes the Flow emits directly ([FLOW-2], [FLOW-7]). Cancellation ([FLOW-8]),
   * Crash ([FLOW-20]), and bubbled failures ([COMP-14]) are never listed. Omit the field when there are none.
   */
  declare readonly failures?: readonly FailureClass[];

  /**
   * ### successors
   *
   * The Successor Flows it may hand off to ([COMP-8]).
   */
  declare readonly successors?: readonly FlowClass[];

  // The state of this execution. Private fields, so that the fields an application declares on
  // its Flow classes never meet them.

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
   * ### #controller
   *
   * Aborts when the execution terminates, so that code still awaiting can stop.
   */
  readonly #controller = new AbortController();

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
   * Work the execution is still waiting for, including callbacks passed to screens ([ACT-6]).
   */
  readonly #work = new Set<AbortController>();

  /**
   * ### constructor
   *
   * Flows are created by the runtime when they are invoked ([FLOW-9]), never with `new`.
   *
   * @throws FlowContractError when called outside the runtime.
   */
  protected constructor() {
    const init = Flow.#pending;
    Flow.#pending = null;
    if (!init) {
      throw new FlowContractError(`${new.target.name} was created with new; a Flow is created when it is invoked.`);
    }
    init.instance = this;
    this.#runtime = init.runtime;
    this.#links = init.links;
    // The caller passed the input in the type the contract declares ([FLOW-2]).
    this.input = init.input as Input;
    // Public methods keep `this` when passed on their own, as in `onPress={flow.complete}`.
    this.complete = this.complete.bind(this);
    this.fail = this.fail.bind(this);
    this.invoke = this.invoke.bind(this);
    this.restart = this.restart.bind(this);
  }

  /**
   * ### signal
   *
   * Aborts when this execution terminates. Pass it to `fetch` and the like, and stop waiting for
   * outside events with it, so that work the Flow no longer needs stops ([ACT-10], [COMP-16]).
   *
   * @returns The signal of this execution; its abort reason is a `ReleasedError`.
   */
  get signal(): AbortSignal {
    return this.#controller.signal;
  }

  /**
   * ### complete
   *
   * Emits a completion ([FLOW-6]). A live execution may complete again later ([FLOW-12]).
   * Completing releases nothing unless `options.release` is set ([ACT-8], [ACT-9]).
   *
   * @typeParam Successor - The Successor Flow `options.handoff` targets, inferred from its `to`.
   * @param this - Only a Flow declaring successors can hand off ([COMP-8]).
   * @param value - The value the completion carries, in the type the contract declares.
   * @param options - How the completion is made. Omitted, it hands off to nothing and releases
   *   nothing.
   * @param options.release - `true` releases every Action of the execution right after the
   *   completion is delivered. Omitted or `false`, the Actions stay.
   * @param options.handoff - The Successor Flow to hand off to (`to`), its input (`input`), and
   *   whether it receives the caller's completion handler (`forwardCompletion`). Omitted, there is
   *   no Handoff.
   * @throws FlowContractError when `options.handoff` targets a Flow that `successors` does not list
   *   ([COMP-8]), or when this is the ApplicationFlow and hands off ([COMP-20]).
   * @throws ReleasedError once this execution has terminated.
   * @example
   * this.complete(post, { release: true, handoff: { to: PostViewFlow, input: { postId: post.id } } });
   */
  complete<Successor extends NonNullable<this["successors"]>[number]>(
    this: Required<Pick<AnyFlow, "successors">>,
    value: Completed,
    options: CompleteOptions<Completed, Successor>,
  ): void;

  /**
   * ### complete
   *
   * Emits a completion without a Handoff ([FLOW-6], [FLOW-12]).
   *
   * @param value - The completion value.
   * @param options - Set release to remove the current Actions after delivery.
   * @throws ReleasedError if the execution can no longer act.
   */
  complete(value: Completed, options?: CompleteOptions<Completed>): void;

  /**
   * ### complete
   *
   * Delivers a completion to the caller and applies the requested release or Handoff ([FLOW-12]).
   *
   * @param value - The value declared by the completing Flow.
   * @param options - Release and Handoff settings for this completion.
   * @throws FlowContractError if the Handoff violates the contract.
   * @throws ReleasedError if the execution can no longer act.
   */
  complete(value: Completed, options: CompleteOptions<Completed, FlowClass> | CompleteOptions<Completed> = {}): void {
    // Every Flow is handled alike from here; the signature has already matched the options to
    // this Flow's completion type and Successor Flows.
    const handled = options as CompleteOptions<unknown, FlowClass>;
    this.#act(() => this.#complete(value, handled));
  }

  /**
   * ### fail
   *
   * Emits a failure whose class `failures` lists ([FLOW-7]), or one of the predefined ones,
   * `Failure.Cancelled` and `Failure.Crashed` ([FLOW-8], [FLOW-20]). Every Action of the execution
   * is released first, so it terminates and runs no further handler ([FLOW-13]).
   *
   * @param this - A Flow with a declared failure contract ([FLOW-7]).
   * @param failure - The failure to emit: an instance of a class `failures` lists, of a subclass of
   *   one, or of `Failure.Cancelled` or `Failure.Crashed`.
   * @throws FlowContractError when `failures` does not list the failure's class ([FLOW-5]).
   * @throws ReleasedError once this execution has terminated.
   * @example
   * this.fail(new UploadRejected({ reason: response.reason }));
   */
  fail(this: Required<Pick<AnyFlow, "failures">>, failure: NonNullable<this["failures"]>[number]["prototype"]): void;

  /**
   * ### fail
   *
   * Emits a predefined failure ([FLOW-8], [FLOW-20]).
   *
   * @param failure - A Cancellation or Crash.
   * @throws ReleasedError if the execution can no longer act.
   */
  fail(failure: Cancelled | Crashed): void;

  /**
   * ### fail
   *
   * Releases this execution and propagates its failure ([FLOW-13]).
   *
   * @param failure - The declared or predefined failure to deliver.
   * @throws FlowContractError if this Flow cannot emit the failure.
   * @throws ReleasedError if the execution can no longer act.
   */
  fail(failure: Failure<unknown>): void {
    this.#act(() => {
      // A Flow emits directly only the failures its contract lists, and the predefined ones
      // ([FLOW-5], [FLOW-7]).
      const listed =
        failure instanceof Cancelled ||
        failure instanceof Crashed ||
        this.failures?.some((type) => failure instanceof type);
      if (!listed) {
        throw new FlowContractError(`${this.name} emitted ${failure.code}, which its failures do not list.`);
      }
      this.#emitFailure(failure);
    });
  }

  /**
   * ### invoke
   *
   * Invokes another Flow: a Flow Invocation ([COMP-1], [COMP-4]). The new execution
   * ([FLOW-9]) becomes a child of this one ([COMP-11]). Register `onCompleted` and `onFailed`
   * in the options object ([COMP-2]). Omit `input` when the Flow takes `void`.
   *
   * @typeParam Target - The Flow class to invoke; its contract types the input and the handlers.
   * @param flow - The Flow class to invoke. It must extend `Flow` and must not be the ApplicationFlow.
   * @param args - Options with the target's input, onCompleted, and ordered onFailed handlers.
   *   A target without input takes just the handlers or no options at all.
   * @returns The handle of the new Flow Invocation, through which the caller releases it.
   * @throws FlowContractError when `flow` is the class the application started with, the
   *   ApplicationFlow ([FLOW-18]).
   * @throws ReleasedError once this execution has terminated.
   * @example
   * this.invoke(AuthenticateFeature.BiometricAuthenticateFlow, {
   *   input: { reason: "Approve payment" },
   *   onCompleted: (credential) => this.pay(credential),
   *   onFailed: [
   *     LockedOut.handle(() => this.invoke(PasswordFlow)),
   *     Failure.Cancelled.handle(() => {}),
   *   ],
   * });
   */
  invoke<Target extends FlowClass>(flow: Target, ...args: InvocationArgs<NoInfer<Target>>): InvocationHandle;

  /**
   * ### invoke
   *
   * Starts a child execution with the input and handlers of this invocation ([COMP-2]).
   *
   * @param flow - The class whose entry point will run.
   * @param options - Input and outcome handlers for this invocation only.
   * @returns A handle that releases the invocation and its successors together.
   * @throws FlowContractError if the target cannot be invoked.
   * @throws ReleasedError if this execution can no longer act.
   */
  invoke(flow: FlowClass, options: Partial<InvocationOptions<unknown, unknown>> = {}): InvocationHandle {
    return this.#act(() => this.#invoke(flow, options.input, options));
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
   * ### run
   *
   * The single entry point, run once per execution ([FLOW-4]). It is ordinary code: computing,
   * talking to servers, and moving between screens need nothing from the runtime. The execution
   * stays live while this code or a handler is still running, while a view is attached to it, or
   * while a Flow it invoked is live ([FLOW-10]); a Flow may show no view at all ([ACT-11]).
   */
  protected abstract run(): HandlerResult;

  /**
   * ### action
   *
   * Binds work started by a screen or external event to this execution ([ACT-6], [FLOW-20]).
   * The returned callback takes ordinary event arguments. It ignores late events after Termination.
   *
   * @typeParam Args - Arguments the screen or event source supplies.
   * @typeParam Value - The value a screen can await from an asynchronous action.
   * @param work - Receives the Action's abort signal followed by the event arguments. Return the
   *   promise for the entire operation so the execution stays live until it settles.
   * @returns A callback that lets the screen await a value. Ignored events and errors handled by
   *   the runtime yield undefined. Returning a value does not emit a Flow completion.
   * @example
   * upload = this.action(async (signal, draft: Draft) => {
   *   const post = await uploadPost(draft, signal);
   *   this.complete(post, { release: true });
   * });
   */
  protected action<Args extends unknown[], Value>(
    work: (signal: AbortSignal, ...args: Args) => Promise<Value>,
  ): (...args: Args) => Promise<Value | undefined> | undefined;

  /**
   * ### action
   *
   * Binds a synchronous event callback ([ACT-6]).
   *
   * @typeParam Args - The event arguments.
   * @param work - A callback that runs while this execution is live.
   * @returns A callback safe to pass to a UI component.
   */
  protected action<Args extends unknown[]>(
    work: (signal: AbortSignal, ...args: Args) => HandlerResult,
  ): (...args: Args) => void;

  /**
   * ### action
   *
   * Tracks each call independently so one event cannot release another event's work ([ACT-6]).
   *
   * @typeParam Args - Event arguments supplied by the caller.
   * @param work - Receives the Action's abort signal before the event arguments.
   * @returns A callback that forwards asynchronous results and ignores events after termination.
   */
  protected action<Args extends unknown[]>(
    work: (signal: AbortSignal, ...args: Args) => unknown,
  ): (...args: Args) => Promise<unknown> | undefined {
    return (...args) => this.#run((signal) => work(signal, ...args));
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
   * @param application - The class the application starts with.
   * @returns The ApplicationFlow Execution, whose entry point has not run.
   * @throws FlowContractError when `application` does not extend `Flow`.
   * @internal
   */
  static createRoot(runtime: FlowRuntime, application: FlowClass): AnyFlow {
    // Typed as a Flow class, but the environment may still pass any class at runtime.
    const prototype: object = application.prototype;
    if (!(prototype instanceof Flow)) {
      throw new FlowContractError(
        `The application was started with ${nameOf(application)}, which does not extend Flow.`,
      );
    }
    return Flow.#create(runtime, application, undefined, {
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
    const failure = flow.#initializationFailure;
    if (failure) {
      flow.#runtime.reportError(failure.value, flow);
      flow.#emitFailure(failure);
      return;
    }
    flow.#run(() => flow.run());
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
    flow.#assertInitialized();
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
   * @throws FlowContractError if initialization is still in progress.
   * @throws ReleasedError once the execution has terminated or stopped processing outcomes.
   */
  #act<Result>(work: () => Result): Result {
    this.#assertInitialized();
    if (!this.#canReceive) {
      throw new ReleasedError(`${this.name} has terminated; it can no longer act.`);
    }
    return work();
  }

  /**
   * ### #run
   *
   * Runs `handler`, the entry point or a handler of this execution, and judges Termination when
   * it returns, or when its promise settles ([COMP-2], [FLOW-10]). A failed execution runs no more
   * handlers ([FLOW-13]), nor does a discarded tree.
   *
   * @param handler - The code to run. An error it throws, or a rejection of the promise it returns,
   *   becomes a Crash.
   * @returns The monitored promise for asynchronous work, otherwise undefined.
   * @throws FlowContractError when running a callback during construction.
   */
  #run(handler: (signal: AbortSignal) => unknown): Promise<unknown> | undefined {
    this.#assertInitialized();
    if (!this.#canReceive) return;
    const action = new AbortController();
    this.#work.add(action);
    /**
     * ### finish
     *
     * Rechecks termination once this callback stops keeping the execution alive ([FLOW-10]).
     */
    const finish = () => {
      if (this.#work.delete(action)) this.#settle();
    };
    /**
     * ### reject
     *
     * Turns a rejection into a Crash only while the Action is live ([FLOW-20]).
     *
     * @param error - The exception thrown by the callback or the reason its promise rejected.
     */
    const reject = (error: unknown) => {
      if (action.signal.aborted) return;
      try {
        this.#crash(error);
      } finally {
        finish();
      }
    };
    let pending: Promise<unknown> | undefined;
    // A synchronous callback may release its Actions and then start another before returning.
    this.#hold(() => {
      try {
        const result: unknown = handler(action.signal);
        if (isPromiseLike(result)) {
          pending = Promise.resolve(result).then((value) => {
            finish();
            return value;
          }, reject);
        } else {
          finish();
        }
      } catch (error) {
        reject(error);
      }
    });
    this.#settle();
    return pending;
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
  #complete(value: unknown, options: CompleteOptions<unknown, FlowClass>): void {
    const handoff = options.handoff;
    if (handoff) this.#assertHandoff(handoff);
    const successor = handoff ? this.#handoff(handoff) : undefined;
    this.#emitted = true;
    this.#hold(() => {
      this.#deliverCompletion(value, { handedOff: successor !== undefined });
      if (options.release && this.#canReceive) this.#releaseActions();
      // The receiver may have released the invocation or restarted the tree ([COMP-10]).
      if (successor) Flow.runEntryPoint(successor);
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
   * @param flowClass - The Flow class to invoke.
   * @param input - The input for the new execution; `undefined` when the Flow takes none.
   * @param handlers - The handlers of the new Flow Invocation.
   * @param handlers.onCompleted - Receives the completions; omitted, they have no receiver.
   * @param handlers.onFailed - Ordered handlers run before the default rules for unhandled failures.
   * @returns The new Flow Invocation, already holding the running execution.
   */
  #invoke(flowClass: FlowClass, input: unknown, handlers: InvocationHandlers<unknown>): Invocation {
    this.#assertInvocable(flowClass);
    const invocation = new Invocation(this, handlers, Flow.#releaseInvocation);
    const flow = Flow.#create(this.#runtime, flowClass, input, {
      parent: this,
      origin: invocation,
      successor: false,
      completionReceiver: handlers.onCompleted?.bind(handlers),
    });
    this.#invocations.add(invocation);
    Flow.runEntryPoint(flow);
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
  #handoff(handoff: Handoff<unknown, FlowClass>): AnyFlow {
    const { parent, origin, completionReceiver } = this.#links;
    // `#assertHandoff` has already rejected the ApplicationFlow, the only execution without them.
    if (!parent || !origin) throw new FlowContractError(`${this.name} cannot hand off without a parent.`);
    return Flow.#create(this.#runtime, handoff.to, handoff.input, {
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
  #assertHandoff(handoff: Handoff<unknown, FlowClass>): void {
    if (this.#isRoot) {
      throw new FlowContractError(`${this.name} is the ApplicationFlow; it cannot hand off.`);
    }
    this.#assertInvocable(handoff.to);
    if (!this.successors?.includes(handoff.to)) {
      throw new FlowContractError(
        `${this.name} handed off to ${nameOf(handoff.to)}, which its successors do not list.`,
      );
    }
  }

  /**
   * ### #assertInitialized
   *
   * Field initializers may prepare callbacks. Actions start no earlier than the entry point ([FLOW-4]).
   *
   * @throws FlowContractError if a field initializer attempts to act before registration.
   */
  #assertInitialized(): void {
    if (this.#constructing) {
      throw new FlowContractError(`${this.name} cannot start work during construction. Start it in run().`);
    }
  }

  /**
   * ### #assertInvocable
   *
   * Flows invoke only Flows, and never the ApplicationFlow, which only the environment invokes
   * ([FLOW-18]).
   *
   * @param flowClass - The class a Flow is about to invoke or hand off to.
   * @throws FlowContractError when `flowClass` does not extend `Flow`, or when it is the
   *   ApplicationFlow.
   */
  #assertInvocable(flowClass: FlowClass): void {
    // Typed as a Flow class, but a caller may still pass any class at runtime.
    const prototype: object = flowClass.prototype;
    if (!(prototype instanceof Flow)) {
      throw new FlowContractError(`${this.name} invoked ${nameOf(flowClass)}, which does not extend Flow.`);
    }
    if (flowClass === this.#runtime.rootFlowClass) {
      throw new FlowContractError(
        `${this.name} invoked ${nameOf(flowClass)}, the ApplicationFlow; only the environment invokes it.`,
      );
    }
  }

  /**
   * ### #create
   *
   * Creates one execution of `flowClass` ([FLOW-9]) without running its entry point.
   *
   * @param runtime - The runtime the execution belongs to.
   * @param flowClass - The Flow class to create.
   * @param input - The input for the execution; `undefined` when it takes none.
   * @param links - How the execution is attached to the Execution Tree.
   * @param links.parent - Its tree parent; `null` only for the ApplicationFlow.
   * @param links.origin - The Flow Invocation it belongs to, which records it; `null` only for the
   *   ApplicationFlow.
   * @param links.completionReceiver - Where its completions go; `undefined` when they have no
   *   receiver.
   * @returns The new execution, recorded by its Flow Invocation.
   */
  static #create(runtime: FlowRuntime, flowClass: FlowClass, input: unknown, links: FlowLinks): AnyFlow {
    const init: FlowInit = { runtime, input, links };
    Flow.#pending = init;
    let flow: AnyFlow;
    try {
      // The protected constructor is the runtime's to call; `prototype` names the instance type.
      flow = new (flowClass as unknown as new () => AnyFlow)();
    } catch (error) {
      if (!init.instance) throw error;
      flow = init.instance;
      flow.#initializationFailure = new Crashed(error);
    } finally {
      Flow.#pending = null;
    }
    flow.#constructing = false;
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
   * ### releaseInvocation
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
      const pending = [...this.#work];
      this.#work.clear();
      const calls = [...this.#invocations];
      if (this.#views.size > 0) {
        this.#views.clear();
        this.#runtime.releaseViews(this);
      }
      for (const action of pending) action.abort(new ReleasedError(`${this.name} released this Action.`));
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
    const reason = new ReleasedError(`${this.name} has terminated.`);
    const origin = this.#links.origin;
    if (!origin) {
      this.#controller.abort(reason);
      return;
    }
    const caller = origin.caller;
    // Abort listeners can synchronously remove the caller's last view before delivery ([COMP-2]).
    caller.#hold(() => {
      origin.flows.delete(this);
      this.#controller.abort(reason);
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
 * @param value - The result of an entry point, handler or screen callback.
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
  forwardCompletion: Handoff<unknown, FlowClass>["forwardCompletion"],
): CompletionReceiver | undefined {
  if (!receiver || forwardCompletion === undefined) return undefined;
  if (forwardCompletion === true) return receiver;
  return (value, info) => receiver(forwardCompletion(value), info);
}

/**
 * ### nameOf
 *
 * The name of a class, for error messages. A Flow's own `name` exists only on its instances, so
 * this is the best available before an instance exists; minifiers may have shortened it.
 *
 * @param flowClass - The class to name, typed as a Flow class but possibly any value at runtime.
 * @returns The class's name, or "a class" when it has none.
 */
function nameOf(flowClass: FlowClass): string {
  // Typed by its `prototype`; at runtime it is a class, which is a function with a name.
  const candidate: unknown = flowClass;
  return typeof candidate === "function" && candidate.name ? candidate.name : "a class";
}

export default Flow;
