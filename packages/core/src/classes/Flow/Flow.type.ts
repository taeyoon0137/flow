/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Cancelled, Crashed, FailureClass } from "../Failures";
import type { FlowRuntime } from "../FlowRuntime";
import type { CompletionInfo, Invocation, InvocationHandle, InvocationHandlers } from "./classes";
import type Flow from "./Flow";

/**
 * ### FlowInterface
 *
 * What a Flow instance offers: its contract ([FLOW-2]), the means to emit outcomes ([FLOW-6]),
 * and to invoke other Flows ([COMP-1]).
 *
 * @typeParam Input - The input the Flow takes.
 * @typeParam Completed - The value its completions carry.
 */
export interface FlowInterface<Input, Completed> {
  /**
   * ### name
   *
   * Names the Flow in error messages and in `onError`.
   */
  readonly name: string;

  /**
   * ### input
   *
   * The input the caller passed.
   */
  readonly input: Input;

  /**
   * ### failures
   *
   * The failure classes the Flow emits directly ([FLOW-7]).
   */
  readonly failures?: readonly FailureClass[];

  /**
   * ### successors
   *
   * The Successor Flows it may hand off to ([COMP-8]).
   */
  readonly successors?: readonly FlowClass[];

  /**
   * ### signal
   *
   * Aborts when this execution terminates.
   */
  readonly signal: AbortSignal;

  /**
   * ### complete
   *
   * Emits a completion ([FLOW-6], [FLOW-12]).
   *
   * @typeParam Successor - The Successor Flow `options.handoff` targets; `never` allows no Handoff.
   * @param this - A Flow that declares its allowed Successor Flows.
   * @param value - The value the completion carries.
   * @param options - How the completion is made. Omitted, it hands off to nothing and releases
   *   nothing.
   * @param options.release - `true` releases every Action right after the completion.
   * @param options.handoff - The Handoff to make together with the completion. Omitted, there is
   *   none.
   */
  complete<Successor extends NonNullable<this["successors"]>[number]>(
    this: Required<Pick<AnyFlow, "successors">>,
    value: Completed,
    options: CompleteOptions<Completed, Successor>,
  ): void;

  /**
   * ### complete
   *
   * Delivers a completion without a Handoff ([FLOW-12]).
   *
   * @param value - The declared completion value.
   * @param options - Set `release` to clear current Actions after delivery.
   */
  complete(value: Completed, options?: CompleteOptions<Completed>): void;

  /**
   * ### fail
   *
   * Emits a failure whose class `failures` lists, or a predefined one ([FLOW-7], [FLOW-13]).
   *
   * @param this - A Flow that declares the failure it can emit.
   * @param failure - The failure to emit.
   */
  fail(this: Required<Pick<AnyFlow, "failures">>, failure: NonNullable<this["failures"]>[number]["prototype"]): void;

  /**
   * ### fail
   *
   * Emits a predefined Cancellation or Crash ([FLOW-8], [FLOW-20]).
   *
   * @param failure - The predefined failure to deliver.
   */
  fail(failure: Cancelled | Crashed): void;

  /**
   * ### invoke
   *
   * Invokes another Flow ([COMP-1], [COMP-4]).
   *
   * @typeParam Target - The Flow class to invoke.
   * @param flow - The Flow class to invoke.
   * @param args - The input and handlers, in one options object. Omitted
   *   handlers ignore completions and apply the default failure rules ([COMP-7], [COMP-14], [COMP-15]).
   * @returns The handle of the new Flow Invocation.
   */
  invoke<Target extends FlowClass>(flow: Target, ...args: InvocationArgs<NoInfer<Target>>): InvocationHandle;

  /**
   * ### restart
   *
   * Requests a Restart ([COMP-10]).
   */
  restart(): void;
}

/**
 * ### FlowClass
 *
 * A Flow class, as passed to `invoke`, named in `successors` and a Handoff's `to`, and held by a
 * Feature. The static marker identifies a class that inherits from Flow. Its `prototype` carries
 * the instance type without making the constructor public.
 *
 * @typeParam Instance - The instance type of the class: one execution of the Flow. Any Flow by
 *   default.
 */
export interface FlowClass<Instance extends AnyFlow = AnyFlow> {
  /**
   * ### [flowClass]
   *
   * Inherited only by Flow classes ([FLOW-2]).
   */
  readonly [flowClass]: true;

  /**
   * ### prototype
   *
   * The instance type of the class: one execution of the Flow.
   */
  readonly prototype: Instance;
}

/**
 * ### ApplicationFlowClass
 *
 * The environment starts the ApplicationFlow without input ([FLOW-18]).
 */
export type ApplicationFlowClass = FlowClass<AnyFlow<void>>;

/**
 * ### AnyFlow
 *
 * Any Flow instance. A Flow's type parameters appear both in what it accepts and in what it
 * produces, so no single instantiation accepts every Flow; this alias is the one place that
 * erases them. The environment can still constrain the input for the application root.
 *
 * @typeParam Input - The input constraint, omitted when handling arbitrary executions.
 */
// biome-ignore lint/suspicious/noExplicitAny: erases the type parameters of any Flow
export type AnyFlow<Input = any> = Flow<Input, any>;

/**
 * ### flowClass
 *
 * A type-only key shared by the base class and its static contract. A function's
 * `prototype` alone can be `any`, even for a React component or an ordinary callback.
 */
export declare const flowClass: unique symbol;

/**
 * ### CompleteOptions
 *
 * Options of `complete`.
 *
 * @typeParam Completed - The completion type of the Flow that completes.
 * @typeParam Successor - The Successor Flow a Handoff may target; `never` allows none.
 */
export interface CompleteOptions<Completed, Successor extends FlowClass = never> {
  /**
   * ### release
   *
   * Releases every Action of the execution right after the completion: its views are removed, so
   * the user cannot return to them, and the Flows it invoked are released ([ACT-9]). Without it
   * the Actions stay ([ACT-8]).
   */
  readonly release?: boolean;

  /**
   * ### handoff
   *
   * Hands off to a Successor Flow together with the completion ([COMP-5]).
   */
  readonly handoff?: Handoff<Completed, Successor>;
}

/**
 * ### Handoff
 *
 * A Handoff to make together with a completion ([COMP-5]): the Successor Flow in `to`, which
 * the Flow's `successors` must list ([COMP-8]), and its input, omitted when it takes `void`. The
 * Successor Flow's completion has no receiver ([COMP-21]) unless `forwardCompletion` hands on the
 * completion handler of this Flow's caller ([COMP-6]).
 *
 * @typeParam Completed - The completion type of the Flow that hands off.
 * @typeParam Successor - The Successor Flow class.
 * @example
 * this.complete(post, { release: true, handoff: { to: PostViewFlow, input: { postId: post.id } } });
 */
export type Handoff<Completed, Successor extends FlowClass> = {
  /**
   * ### to
   *
   * The Successor Flow ([COMP-5]).
   */
  readonly to: Successor;

  /**
   * ### forwardCompletion
   *
   * Hands on the completion handler of this Flow's caller ([COMP-6]): `true` when the Successor
   * Flow's completion already fits it, or a function that converts that completion.
   */
  readonly forwardCompletion?: ForwardCompletion<Successor, Completed>;
} & HandoffInput<InputOf<Successor>>;

/**
 * ### InvocationOptions
 *
 * The input and handlers for a single call to a Flow that expects input ([FLOW-2]).
 *
 * @typeParam Input - The input declared by the target Flow.
 * @typeParam Completed - The value delivered to the caller for each completion.
 */
export interface InvocationOptions<Input, Completed> extends InvocationHandlers<Completed> {
  /**
   * ### input
   *
   * The value supplied to this execution before its entry point runs.
   */
  readonly input: Input;
}

/**
 * ### InvocationArgs
 *
 * One options object. The input is required precisely when the target requires it ([FLOW-2]).
 *
 * @typeParam Target - The invoked Flow class.
 */
// biome-ignore lint/suspicious/noConfusingVoidType: void is a Flow with no input
export type InvocationArgs<Target extends FlowClass> = [InputOf<Target>] extends [void | undefined]
  ? [options?: InvocationHandlers<CompletedOf<Target>>]
  : [options: InvocationOptions<InputOf<Target>, CompletedOf<Target>>];

/**
 * ### InputOf
 *
 * The input type of a Flow class's contract.
 *
 * @typeParam Class - The Flow class.
 */
export type InputOf<Class extends FlowClass> = Class["prototype"]["input"];

/**
 * ### CompletedOf
 *
 * The completion type of a Flow class's contract.
 *
 * @typeParam Class - The Flow class.
 */
export type CompletedOf<Class extends FlowClass> =
  Class["prototype"] extends Flow<infer _Input, infer Completed> ? Completed : never;

/**
 * ### HandoffInput
 *
 * The Successor Flow's input: optional when it takes `void` (or `undefined`).
 *
 * @typeParam Input - The input type of the Successor Flow.
 */
// biome-ignore lint/suspicious/noConfusingVoidType: `void` is how a Flow without input is declared
type HandoffInput<Input> = [Input] extends [void | undefined]
  ? {
      /**
       * ### input
       *
       * The Successor Flow's input; it takes none.
       */
      readonly input?: Input;
    }
  : {
      /**
       * ### input
       *
       * The Successor Flow's input.
       */
      readonly input: Input;
    };

/**
 * ### ForwardCompletion
 *
 * `true` type-checks only when the Successor Flow's completion fits the handler.
 *
 * @typeParam Successor - The Successor Flow class.
 * @typeParam Completed - The completion type the handed-on handler expects.
 */
type ForwardCompletion<Successor extends FlowClass, Completed> =
  ((value: CompletedOf<Successor>) => Completed) | ([CompletedOf<Successor>] extends [Completed] ? true : never);

/**
 * ### FlowInit
 *
 * What a Flow under construction receives from the execution that creates it.
 */
export interface FlowInit {
  /**
   * ### instance
   *
   * Captures the execution before derived field initializers run ([FLOW-20]).
   */
  instance?: AnyFlow;

  /**
   * ### runtime
   *
   * The runtime the execution belongs to.
   */
  readonly runtime: FlowRuntime;

  /**
   * ### input
   *
   * The input the caller passed.
   */
  readonly input: unknown;

  /**
   * ### links
   *
   * How the execution is attached to the Execution Tree.
   */
  readonly links: FlowLinks;
}

/**
 * ### FlowLinks
 *
 * How an execution is attached to the Execution Tree. All empty for the ApplicationFlow.
 */
export interface FlowLinks {
  /**
   * ### parent
   *
   * The tree parent ([COMP-11]).
   */
  readonly parent: AnyFlow | null;

  /**
   * ### origin
   *
   * The Flow Invocation the execution belongs to ([ACT-6], [COMP-7]).
   */
  readonly origin: Invocation | null;

  /**
   * ### successor
   *
   * True for an execution created by Handoff ([COMP-7], [COMP-11]).
   */
  readonly successor: boolean;

  /**
   * ### completionReceiver
   *
   * `undefined` when its completions have no receiver ([COMP-21]).
   */
  readonly completionReceiver: CompletionReceiver | undefined;
}

/**
 * ### CompletionReceiver
 *
 * Where an execution's completions go: the completion handler of its caller, or the one handed on
 * to it ([COMP-4], [COMP-6]).
 *
 * @param value - The value the completion carries.
 * @param info - What the receiver learns about the completion ([COMP-9]).
 */
export type CompletionReceiver = (value: unknown, info: CompletionInfo) => HandlerResult;

/**
 * ### HandlerResult
 *
 * What an entry point or a handler returns. Anything may be returned, so a handler can be a
 * one-line arrow such as `() => this.invoke(NextFlow)`. A returned promise keeps the handler
 * running, and Termination waiting, until the promise settles ([COMP-2]).
 */
// biome-ignore lint/suspicious/noConfusingVoidType: `void` lets a handler return anything, promises included
export type HandlerResult = void;
