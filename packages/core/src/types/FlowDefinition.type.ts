/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { FailureClass } from "@/classes";

/**
 * ### contract
 *
 * Type-only identity for the input and completion declared together ([FLOW-2]).
 */
declare const contract: unique symbol;

/**
 * ### FlowDefinition
 *
 * Static contract shared by all invocations. The entry point is private to the runtime.
 *
 * @typeParam Input - Value supplied by the caller.
 * @typeParam Completed - Value delivered on each completion.
 * @typeParam Kinds - Classes indexed by their contract names.
 */
export interface FlowDefinition<
  Input = unknown,
  Completed = unknown,
  Kinds extends Readonly<Record<string, FailureClass>> = Readonly<Record<string, FailureClass>>,
> {
  /**
   * ### contract
   *
   * The declared types, never read at runtime.
   */
  readonly [contract]: readonly [Input, Completed];

  /**
   * ### name
   *
   * Diagnostic label for errors.
   */
  readonly name: string;

  /**
   * ### failures
   *
   * Failures this definition can emit directly ([FLOW-7]).
   */
  readonly failures?: Kinds;

  /**
   * ### successors
   *
   * Allowed handoff targets ([COMP-8]).
   */
  readonly successors?: readonly FlowDefinition[];
}

/**
 * ### ApplicationFlow
 *
 * The environment supplies no input to the root ([FLOW-18]).
 */
export type ApplicationFlow = FlowDefinition<void>;

/**
 * ### InputOf
 *
 * The input required by a definition.
 *
 * @typeParam Target - The requested Flow.
 */
export type InputOf<Target extends FlowDefinition> = Target[typeof contract][0];

/**
 * ### CompletedOf
 *
 * The value of each completion.
 *
 * @typeParam Target - The requested Flow.
 */
export type CompletedOf<Target extends FlowDefinition> = Target[typeof contract][1];
