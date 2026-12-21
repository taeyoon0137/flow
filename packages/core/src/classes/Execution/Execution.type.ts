/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { CompleteOptions, FlowDefinition } from "@/types";
import type { Failure } from "../Failures";
import type { CompletionInfo, Invocation, InvocationOptions, PreparedFlow } from "./classes";
import type Execution from "./Execution";

/**
 * ### AnyFlow
 *
 * An execution held by the runtime or a router binding.
 *
 * @typeParam Input - Value supplied by the caller.
 * @typeParam Completed - Payload delivered on each completion.
 */
// biome-ignore lint/suspicious/noExplicitAny: a host tracks heterogeneous completions without invoking them.
export type AnyFlow<Input = unknown, Completed = any> = Execution<Input, Completed>;

/**
 * ### ExecutionInterface
 *
 * Runtime operations used by bindings. Application contracts are checked at their typed boundary.
 *
 * @typeParam Input - Value supplied by the caller.
 * @typeParam Completed - Payload delivered on each completion.
 */
export interface ExecutionInterface<Input, Completed> {
  /**
   * ### definition
   *
   * Definition shared across executions.
   */
  readonly definition: FlowDefinition;

  /**
   * ### name
   *
   * Name used in diagnostics.
   */
  readonly name: string;

  /**
   * ### input
   *
   * Input of this invocation.
   */
  readonly input: Input;

  /**
   * ### prepare
   *
   * Prepares a call from this execution.
   *
   * @typeParam Target - The selected definition.
   * @param target - The Flow to invoke.
   * @param defaults - Shared result handlers.
   * @returns A reusable caller-bound handle.
   */
  prepare<Target extends FlowDefinition>(
    target: Target,
    defaults?: InvocationOptions<NoInfer<Target>>,
  ): PreparedFlow<Target>;

  /**
   * ### complete
   *
   * Emits a result without ending this execution ([FLOW-12]).
   *
   * @typeParam Successor - Handoff target, if any.
   * @param value - Completion payload.
   * @param options - Optional release or handoff.
   */
  complete<Successor extends FlowDefinition = never>(
    value: Completed,
    options?: CompleteOptions<Completed, Successor>,
  ): void;

  /**
   * ### fail
   *
   * Terminates this execution with a failure.
   *
   * @param failure - The declared or predefined failure.
   */
  fail(failure: Failure<unknown>): void;

  /**
   * ### restart
   *
   * Discards the tree and starts a new root ([COMP-10]).
   */
  restart(): void;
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
 * one-line arrow such as `() => prepare(NextFlow).start()`. A returned promise keeps the handler
 * running, and Termination waiting, until the promise settles ([COMP-2]).
 */
// biome-ignore lint/suspicious/noConfusingVoidType: `void` lets a handler return anything, promises included
export type HandlerResult = void;
