/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { CompleteOptions, Failure, FlowDefinition, InputOf } from "@taeyoon0137/flow-core";

/**
 * ### FailureMap
 *
 * Concrete failures keyed by the names exposed to the execution ([FLOW-7]).
 */
export type FailureMap = Record<string, new (...args: never) => Failure<unknown>>;

/**
 * ### SuccessorMap
 *
 * Handoff destinations keyed by their local names ([COMP-8]).
 */
export type SuccessorMap = Record<string, FlowDefinition>;

/**
 * ### FailureMethods
 *
 * An unspecialized Failure.define constructor defaults to a payload-free failure.
 *
 * @typeParam Kinds - The failures declared by this definition.
 */
export type FailureMethods<Kinds extends FailureMap> = {
  readonly [Name in keyof Kinds]: (
    ...args: Kinds[Name] extends ReturnType<typeof Failure.define> ? [] : ConstructorParameters<Kinds[Name]>
  ) => void;
} & {
  /**
   * ### Cancelled
   *
   * Ends the execution with Cancellation ([FLOW-8]).
   */
  readonly Cancelled: () => void;

  /**
   * ### Crashed
   *
   * @param error - The unexpected error that stopped the execution ([FLOW-20]).
   */
  readonly Crashed: (error: unknown) => void;
};

/**
 * ### destination
 *
 * Handoffs can only be constructed through a declared successor.
 */
declare const destination: unique symbol;

/**
 * ### Handoff
 *
 * Opaque instruction passed to complete ([COMP-5]).
 *
 * @typeParam Completed - Value accepted by the original completion handler.
 * @typeParam Targets - Successors declared by the owner.
 */
export type Handoff<Completed, Targets extends SuccessorMap> = {
  readonly [destination]: readonly [Completed, Targets[keyof Targets]];
};

/**
 * ### HandoffMethods
 *
 * Each target determines its input and which completion conversions are allowed ([COMP-6]).
 *
 * @typeParam Completed - Value accepted by the original completion handler.
 * @typeParam Targets - Declared successors.
 */
export type HandoffMethods<Completed, Targets extends SuccessorMap> = {
  readonly [Name in keyof Targets]: (
    input: InputOf<Targets[Name]>,
    options?: Pick<NonNullable<CompleteOptions<Completed, Targets[Name]>["handoff"]>, "forwardCompletion">,
  ) => Handoff<Completed, Targets>;
};
