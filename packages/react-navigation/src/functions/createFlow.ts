/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createFlow as define, FlowContractError, FlowRuntime } from "@taeyoon0137/flow-core";

import { NavigationHost } from "@/classes";

import { contexts, isTerminated } from "./flowContext";
import { bindOutcomes, prepareOutcomes } from "./outcomes";

import type { AnyFlow, FlowDefinition } from "@taeyoon0137/flow-core";
import type { FailureMap, SuccessorMap } from "@/types";
import type { CreateFlow, Entry, FlowOptions } from "./createFlow.type";

/**
 * ### createFlow
 *
 * Creates a Flow definition. Supplying a contract first lets the options retain their
 * inferred types. A definition without payloads accepts its options and entry directly.
 *
 * @example
 * const ReadFlow = createFlow<{ input: { id: string } }>()(
 *   { screens },
 *   ({ input, navigation }) => navigation.push("Entry", input),
 * );
 */
export const createFlow: CreateFlow = defineFlow as unknown as CreateFlow;

/**
 * ### defineFlow
 *
 * @param definition - Options or an entry. Omitted when specializing the contract.
 * @param start - Entry for a definition with options.
 * @returns The definition function or the immutable definition.
 * @throws FlowContractError if the entry or contract is invalid.
 */
function defineFlow(
  definition?: FlowOptions<unknown, unknown, object, unknown, FailureMap, SuccessorMap> | Entry<never>,
  start?: Entry<never>,
): FlowDefinition | CreateFlow {
  if (definition === undefined && start === undefined) return createFlow;
  const options = typeof definition === "function" ? {} : (definition ?? {});
  const entry = typeof definition === "function" ? definition : start;
  if (typeof entry !== "function") throw new FlowContractError("Provide an entry point to createFlow.");
  const outcomes = prepareOutcomes(options.failures, options.successors);
  return define(
    (execution) => {
      const { input, prepare, restart } = execution;
      const controls = {
        input,
        ...bindOutcomes(execution, outcomes),
        restart: () => {
          if (!isTerminated(execution)) restart();
        },
      };
      const initial = { ...controls, prepare, navigation: NavigationHost.of(execution).navigationFor(execution) };
      const state = (options.state as ((context: typeof initial) => unknown) | undefined)?.(initial);
      if (isTerminated(execution)) return;
      const listeners = new Set<() => void>();
      /**
       * ### setState
       *
       * Publishes immutable snapshots only to screens of this execution ([FLOW-15]).
       *
       * @param update - The next value or an updater based on the latest snapshot.
       */
      const setState = (update: unknown) => {
        if (isTerminated(execution)) return;
        const next: unknown = typeof update === "function" ? update(snapshot.state) : update;
        if (isTerminated(execution) || Object.is(next, snapshot.state)) return;
        snapshot = { ...snapshot, state: next };
        for (const notify of listeners) notify();
      };
      let snapshot = { ...controls, state, setState };
      const context = {
        ...initial,
        setState,
        /**
         * ### state
         *
         * @returns The most recent value, including updates from other screens.
         */
        get state() {
          return snapshot.state;
        },
      };
      contexts.set(execution, {
        entry: context,
        /**
         * ### getSnapshot
         *
         * React may process a queued update after release but before the route unmounts ([ACT-10]).
         *
         * @returns The current snapshot while the execution owns the screen, otherwise null.
         */
        getSnapshot: () => (isTerminated(execution) ? null : snapshot),
        /**
         * ### subscribe
         *
         * @param notify - Refreshes this screen when the execution publishes state.
         * @returns A function that detaches the screen.
         */
        subscribe: (notify) => {
          listeners.add(notify);
          return () => listeners.delete(notify);
        },
      });
      const result: unknown = (entry as Entry<typeof context>)(context);
      if (typeof result === "function") return registerCleanup(execution, () => result());
      if (result && typeof result === "object" && "then" in result) {
        return Promise.resolve<unknown>(result).then((cleanup) => {
          if (typeof cleanup === "function") registerCleanup(execution, () => cleanup());
        });
      }
    },
    {
      name: options.name ?? (entry.name || "Flow"),
      screens: options.screens ?? {},
      failures: outcomes.failures,
      successors: Object.values(outcomes.successors),
    },
  );
}

/**
 * ### registerCleanup
 *
 * An async entry can finish after a restart or explicit release ([COMP-10]).
 *
 * @param execution - The owner of the resource.
 * @param cleanup - Releases the resource exactly once.
 */
function registerCleanup(execution: AnyFlow, cleanup: () => unknown) {
  /**
   * ### dispose
   *
   * Reports cleanup errors even when an async entry returns after termination.
   */
  const dispose = () => {
    const runtime = FlowRuntime.of(execution);
    try {
      Promise.resolve(cleanup()).catch((error: unknown) => runtime.reportError(error, execution));
    } catch (error) {
      runtime.reportError(error, execution);
    }
  };
  const context = contexts.get(execution);
  if (context) context.cleanup = dispose;
  else dispose();
}
