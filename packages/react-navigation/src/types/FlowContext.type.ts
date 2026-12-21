/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { AnyFlow, CompletedOf, FlowDefinition, InputOf } from "@taeyoon0137/flow-core";
import type { Dispatch, SetStateAction } from "react";
import type { FlowNavigation } from "./FlowNavigation.type";
import type { FailureMap, FailureMethods, Handoff, HandoffMethods, SuccessorMap } from "./Outcomes.type";

/**
 * ### FlowContext
 *
 * Values available inside the entry point and callbacks that capture it.
 *
 * @typeParam Input - Required input, or void when omitted.
 * @typeParam Completed - Payload delivered on every completion.
 * @typeParam State - Execution-local state shared with screens.
 * @typeParam Kind - Failure classes allowed by the definition.
 * @typeParam Successor - Declared handoff targets.
 */
export interface FlowContext<Input, Completed, State, Kind extends FailureMap, Successor extends SuccessorMap> {
  /**
   * ### input
   *
   * Input supplied by this invocation.
   */
  readonly input: Input;

  /**
   * ### state
   *
   * Shared for the lifetime of one execution ([FLOW-15]).
   */
  readonly state: State;

  /**
   * ### setState
   *
   * Replaces this execution's shared state and refreshes its mounted screens.
   *
   * @param value - The next state or a pure updater, as in React.
   */
  readonly setState: Dispatch<SetStateAction<State>>;

  /**
   * ### navigation
   *
   * Navigation bound to this execution.
   */
  readonly navigation: FlowNavigation;

  /**
   * ### prepare
   *
   * Prepares another Flow in ordinary code. In a component, use useFlow instead.
   *
   * @param target - Definition to prepare.
   * @param defaults - Shared result handlers.
   * @returns A reusable handle for independent calls.
   */
  readonly prepare: AnyFlow["prepare"];

  /**
   * ### complete
   *
   * Delivers a result each time the purpose is achieved ([FLOW-12]).
   *
   * @param value - The completion payload.
   * @param target - An optional handoff prepared by this execution.
   */
  readonly complete: {
    (value: Completed): void;
    (value: Completed, target?: Handoff<Completed, Successor>): void;

    /**
     * ### release
     *
     * Delivers the completion and releases current Actions ([ACT-9]).
     *
     * @param value - The same payload as complete, omitted for a void result.
     * @param target - An optional handoff prepared by this execution.
     */
    release(value: Completed): void;
    release(value: Completed, target?: Handoff<Completed, Successor>): void;
  };

  /**
   * ### fail
   *
   * Emits a declared failure, Cancellation or Crash ([FLOW-7], [FLOW-13]).
   */
  readonly fail: FailureMethods<Kind>;

  /**
   * ### handoff
   *
   * Prepares a successor for complete or complete.release without starting it ([COMP-5]).
   */
  readonly handoff: HandoffMethods<Completed, Successor>;

  /**
   * ### restart
   *
   * Starts a fresh application tree without delivering old outcomes ([COMP-10]).
   */
  readonly restart: () => void;
}

/**
 * ### binding
 *
 * Type-only metadata for screens and links. Initializers stay private to the definition.
 */
declare const binding: unique symbol;

/**
 * ### RegisteredFlow
 *
 * The inferred screen barrel and contract for one definition.
 *
 * @typeParam Input - Value required at start.
 * @typeParam Completed - Completion payload.
 * @typeParam Screens - Registered route components.
 * @typeParam State - Shared execution state.
 * @typeParam Kind - Declared failure classes.
 * @typeParam Successor - Declared handoff targets.
 */
export type RegisteredFlow<
  Input,
  Completed,
  Screens,
  State,
  Kind extends FailureMap,
  Successor extends SuccessorMap,
> = FlowDefinition<Input, Completed, Kind> & {
  /**
   * ### failures
   *
   * Named classes used to infer failure payloads.
   */
  readonly failures: Kind;

  /**
   * ### screens
   *
   * Static components registered by createFeature.
   */
  readonly screens: Screens;

  /**
   * ### binding
   *
   * The execution and screen types associated with this definition.
   */
  readonly [binding]: FlowContext<Input, Completed, State, Kind, Successor>;
};

/**
 * ### FlowContextOf
 *
 * Resolves the context for an existing definition, including native URL handlers.
 *
 * @typeParam Target - A Flow definition.
 */
export type FlowContextOf<Target extends FlowDefinition> = Target extends {
  readonly [binding]: infer Context;
}
  ? Context
  : FlowContext<InputOf<Target>, CompletedOf<Target>, undefined, Record<never, never>, Record<never, never>>;

/**
 * ### ScreenFlow
 *
 * A screen receives its own execution. Child calls and navigation use React hooks.
 *
 * @typeParam Target - The owner of this route.
 */
export type ScreenFlow<Target extends FlowDefinition> = Omit<FlowContextOf<Target>, "navigation" | "prepare">;
