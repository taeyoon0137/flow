/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { CompletedOf, FlowDefinition, InputOf } from "./FlowDefinition.type";

/**
 * ### CompleteOptions
 *
 * Options of `complete`.
 *
 * @typeParam Completed - The completion type of the Flow that completes.
 * @typeParam Successor - The Successor Flow a Handoff may target; `never` allows none.
 */
export interface CompleteOptions<Completed, Successor extends FlowDefinition = never> {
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
 * @typeParam Successor - The Successor Flow definition.
 * @example
 * complete(post, { release: true, handoff: { to: PostViewFlow, input: { postId: post.id } } });
 */
export type Handoff<Completed, Successor extends FlowDefinition> = Successor extends FlowDefinition
  ? {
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
    } & HandoffInput<InputOf<Successor>>
  : never;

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
 * @typeParam Successor - The Successor Flow definition.
 * @typeParam Completed - The completion type the handed-on handler expects.
 */
type ForwardCompletion<Successor extends FlowDefinition, Completed> =
  ((value: CompletedOf<Successor>) => Completed) | ([CompletedOf<Successor>] extends [Completed] ? true : never);
