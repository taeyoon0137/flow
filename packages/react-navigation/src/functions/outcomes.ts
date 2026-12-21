/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Failure, FlowContractError, isCompletionInfo, isFlow } from "@taeyoon0137/flow-core";

import { isTerminated } from "./flowContext";

import type { AnyFlow, CompleteOptions, FlowDefinition } from "@taeyoon0137/flow-core";
import type { FailureMap, SuccessorMap } from "@/types";

/**
 * ### prepareOutcomes
 *
 * Snapshot named declarations once so mutation cannot diverge from the Core contract ([FLOW-2]).
 *
 * @param failures - User-defined direct failures.
 * @param successors - Allowed handoff destinations.
 * @returns The same declarations used for validation and execution controls.
 * @throws FlowContractError for an invalid or reserved declaration.
 */
export function prepareOutcomes(failures: FailureMap = {}, successors: SuccessorMap = {}) {
  if ([failures, successors].some((map) => !map || typeof map !== "object" || Array.isArray(map))) {
    throw new FlowContractError("Declare failures and successors as named objects.");
  }
  const kinds = { ...failures };
  const targets = { ...successors };
  for (const [name, target] of Object.entries(targets)) {
    if (!isFlow(target)) throw new FlowContractError(`Invalid successor "${name}".`);
  }
  return { failures: Object.freeze(kinds), successors: Object.freeze(targets) };
}

/**
 * ### bindOutcomes
 *
 * Only the issuing execution may submit a prepared handoff. Core checks the actual
 * destination and failure identities before delivering either outcome ([FLOW-7], [COMP-8]).
 *
 * @param execution - Owner of the generated methods.
 * @param outcomes - Frozen declaration maps.
 * @returns Stable controls shared by the entry and its screens.
 */
export function bindOutcomes(execution: AnyFlow, outcomes: ReturnType<typeof prepareOutcomes>) {
  const kinds: FailureMap = { ...outcomes.failures, Cancelled: Failure.Cancelled, Crashed: Failure.Crashed };
  const fail = Object.create(null) as Record<string, (...args: unknown[]) => void>;
  for (const [name, Kind] of Object.entries(kinds)) {
    fail[name] = (...args) => {
      if (!isTerminated(execution)) execution.fail(Reflect.construct(Kind, args));
    };
  }

  const pending = new WeakMap<object, NonNullable<CompleteOptions<unknown, FlowDefinition>["handoff"]>>();
  const handoff = Object.create(null) as Record<
    string,
    (input: unknown, options?: { forwardCompletion?: true | ((value: unknown) => unknown) }) => object
  >;
  for (const [name, to] of Object.entries(outcomes.successors)) {
    handoff[name] = (input, options) => {
      const token = Object.freeze({});
      pending.set(token, { to, input, forwardCompletion: options?.forwardCompletion });
      return token;
    };
  }

  /**
   * ### deliver
   *
   * @param value - Completion payload.
   * @param target - An optional prepared handoff.
   * @param release - Whether to release the current Actions after delivery.
   * @throws FlowContractError for a forged or foreign handoff.
   */
  const deliver = (value: unknown, target: object | undefined, release: boolean) => {
    if (isTerminated(execution)) return;
    if (isCompletionInfo(target)) target = undefined;
    const next = target === undefined ? undefined : pending.get(target);
    if (target !== undefined && !next) throw new FlowContractError("Prepare the handoff on the completing execution.");
    execution.complete(value, { release, handoff: next });
  };
  const complete = Object.assign((value: unknown, target?: object) => deliver(value, target, false), {
    release: (value: unknown, target?: object) => deliver(value, target, true),
  });
  return { complete, fail: Object.freeze(fail), handoff: Object.freeze(handoff) };
}
