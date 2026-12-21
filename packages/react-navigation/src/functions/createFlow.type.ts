/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { FailureMap, FlowContext, RegisteredFlow, SuccessorMap } from "@/types";

/**
 * ### Entry
 *
 * The execution's only starting point ([FLOW-4]). A contextual void return lets
 * TypeScript finish registering the screen barrel before checking navigation calls.
 * The runtime still tracks returned promises and registers cleanup functions.
 *
 * @typeParam Context - Context inferred from the Flow contract and options.
 * @param context - The execution that has just started.
 */
export type Entry<Context> = (context: Context) => void;

/**
 * ### FlowOptions
 *
 * Static information and factories. Each inferred value has a single source.
 *
 * @typeParam Input - Invocation input.
 * @typeParam Completed - Completion payload.
 * @typeParam Screens - Screen barrel.
 * @typeParam State - State created once per invocation.
 * @typeParam Kind - Failure classes.
 * @typeParam Successor - Handoff targets.
 */
export interface FlowOptions<
  Input,
  Completed,
  Screens,
  State,
  Kind extends FailureMap,
  Successor extends SuccessorMap,
> {
  /**
   * ### name
   *
   * Stable diagnostic label for minified applications.
   */
  readonly name?: string;

  /**
   * ### screens
   *
   * Routes owned by this definition.
   */
  readonly screens?: Screens;

  /**
   * ### successors
   *
   * Allowed handoff destinations ([COMP-8]).
   */
  readonly successors?: Successor;

  /**
   * ### failures
   *
   * Failures emitted directly ([FLOW-7]).
   */
  readonly failures?: { [Name in keyof Kind]: Name extends "Cancelled" | "Crashed" | "Failure" ? never : Kind[Name] };

  /**
   * ### state
   *
   * Creates the state shared by the execution's screens ([FLOW-15]).
   *
   * @param context - Execution controls and input, before state exists.
   * @returns State for this invocation.
   */
  readonly state?: (
    context: Omit<FlowContext<Input, Completed, undefined, NoInfer<Kind>, NoInfer<Successor>>, "state" | "setState">,
  ) => State;
}

/**
 * ### DefineFlow
 *
 * Infers the runtime contract after input and completion types are known ([FLOW-2]).
 *
 * @typeParam Input - Value passed to start.
 * @typeParam Completed - Payload of each completion.
 */
export interface DefineFlow<Input, Completed> {
  /**
   * ### createFlow
   *
   * @param entry - Entry point without additional options.
   * @returns The immutable definition.
   */
  (
    entry: Entry<FlowContext<Input, Completed, undefined, Record<never, never>, Record<never, never>>>,
  ): RegisteredFlow<Input, Completed, Record<never, never>, undefined, Record<never, never>, Record<never, never>>;

  /**
   * ### createFlow
   *
   * @typeParam Screens - Screen barrel.
   * @typeParam State - Execution-local state.
   * @typeParam Kind - Direct failures.
   * @typeParam Successor - Handoff destinations.
   * @param options - Screen, state and outcome declarations.
   * @param entry - Runs once after initialization and may return cleanup.
   * @returns The definition with inferred screens and controls.
   */
  <
    Screens extends object = Record<never, never>,
    State = undefined,
    Kind extends FailureMap = Record<never, never>,
    Successor extends SuccessorMap = Record<never, never>,
  >(
    options: FlowOptions<Input, Completed, Screens, State, Kind, Successor>,
    entry: Entry<FlowContext<Input, Completed, NoInfer<State>, NoInfer<Kind>, NoInfer<Successor>>>,
  ): RegisteredFlow<Input, Completed, Screens, State, Kind, Successor>;
}

/**
 * ### CreateFlow
 *
 * The first call fixes only the explicitly supplied fields. The returned function infers
 * all options independently, avoiding TypeScript's defaulting of omitted type arguments.
 */
export interface CreateFlow extends DefineFlow<void, void> {
  /**
   * ### createFlow
   *
   * @typeParam Contract - Input and completion payload types. Omitted fields default to void.
   * @returns The same definition function specialized for this contract.
   */
  <Contract extends { input?: unknown; completed?: unknown }>(): DefineFlow<
    Contract extends { input: infer Input } ? Input : void,
    Contract extends { completed: infer Completed } ? Completed : void
  >;
}
