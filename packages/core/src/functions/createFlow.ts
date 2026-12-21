/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { FlowContractError } from "@/classes/Errors";
import { Failure } from "@/classes/Failures";

import type { AnyFlow } from "@/classes";
import type { FlowDefinition } from "@/types";

/**
 * ### entries
 *
 * Definitions identify their own entry points. No execution or parent is ambient ([COMP-12]).
 */
const entries = new WeakMap<FlowDefinition, (execution: AnyFlow) => void>();

/**
 * ### createFlow
 *
 * Registers one entry point without starting an execution ([FLOW-4], [FLOW-9]).
 * Bindings may attach static metadata alongside the contract.
 *
 * @typeParam Input - Invocation input.
 * @typeParam Completed - Value delivered for each completion.
 * @typeParam Options - Static metadata supplied by the binding.
 * @param entry - Runs once for each new execution.
 * @param options - Diagnostic name, failures, successors and binding metadata.
 * @returns The immutable identity passed to callers and handoffs.
 * @throws FlowContractError for invalid or reserved failure declarations.
 */
export function createFlow<Input = void, Completed = void, const Options extends object = object>(
  entry: (execution: AnyFlow<Input, Completed>) => void,
  options?: Options & Partial<Pick<FlowDefinition, "name" | "successors" | "failures">>,
): FlowDefinition<Input, Completed> & Readonly<Options> {
  const failures = options?.failures;
  if (failures !== undefined) {
    if (!failures || typeof failures !== "object" || Array.isArray(failures)) {
      throw new FlowContractError("Declare failures as a named object.");
    }
    for (const [name, kind] of Object.entries(failures)) {
      if (
        name === "Failure" ||
        name === "Cancelled" ||
        name === "Crashed" ||
        typeof kind !== "function" ||
        !(kind.prototype instanceof Failure)
      ) {
        throw new FlowContractError(`Invalid or reserved failure "${name}".`);
      }
    }
  }
  const definition = Object.freeze({
    ...options,
    name: options?.name ?? (entry.name || "Flow"),
    ...(options?.failures && { failures: Object.freeze({ ...options.failures }) }),
    ...(options?.successors && { successors: Object.freeze([...options.successors]) }),
  }) as FlowDefinition<Input, Completed> & Readonly<Options>;
  entries.set(definition, entry as (execution: AnyFlow) => void);
  return definition;
}

/**
 * ### isFlow
 *
 * Checks a definition by identity, including across Features ([FEAT-4]).
 *
 * @param value - A potential Flow definition.
 * @returns Whether this runtime knows the entry point.
 */
export function isFlow(value: unknown): value is FlowDefinition {
  return value !== null && typeof value === "object" && entries.has(value as FlowDefinition);
}

/**
 * ### enterFlow
 *
 * Runs registered code after the execution has been linked into the tree.
 *
 * @param definition - Validated invocation target.
 * @param execution - New execution, never shared between invocations.
 * @returns The entry point's result, including any promise tracked by the runtime.
 */
export function enterFlow(definition: FlowDefinition, execution: AnyFlow) {
  return entries.get(definition)?.(execution);
}
