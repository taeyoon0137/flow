/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useInsertionEffect, useState } from "react";

import { useOwner } from "../useOwner";

import type { AnyFlow, FlowDefinition, InvocationArgs, InvocationOptions, PreparedFlow } from "@taeyoon0137/flow-core";

/**
 * ### useFlow
 *
 * Prepares `target` to start from the screen's own Flow Execution. Rendering starts nothing and
 * releases nothing: call `start` from an event handler or effect. The prepared Flow stops
 * accepting `start` once the screen unmounts, the hook is called with another Flow, or the screen
 * belongs to another execution.
 *
 * @typeParam Target - The Flow to start.
 * @param target - The Flow the screen starts.
 * @param defaults - Result handlers used unless overridden at start.
 * @returns The prepared Flow, whose `start` takes the options of `target`.
 * @throws FlowContractError when the screen belongs to no Flow: the application has ended, or the
 *   screen's route is not in the navigation state yet.
 * @example
 * const LegacySignInScreen = () => {
 *   const signInFlow = useFlow(SignInFlow, { onFailed: { Cancelled: Failure.Cancelled.ignore } });
 *   return (
 *     <Button
 *       title="Sign in"
 *       onPress={() => signInFlow.start()}
 *     />
 *   );
 * };
 */
export function useFlow<Target extends FlowDefinition>(
  target: Target,
  defaults?: InvocationOptions<NoInfer<Target>>,
): PreparedFlow<Target> {
  const owner = useOwner();
  const [previous, setBinding] = useState(() => bind(owner, target));
  let binding = previous;
  if (previous.owner !== owner || previous.target !== target) {
    binding = bind(owner, target);
    setBinding(binding);
  }

  // Publish only committed callbacks, before child layout effects can call start.
  useInsertionEffect(() => binding.connect(defaults), [binding, defaults]);
  return binding.handle;
}

/**
 * ### bind
 *
 * @typeParam Target - The selected definition.
 * @param owner - Execution owning this screen.
 * @param target - Definition prepared by this hook.
 * @returns A stable handle that cannot be revived after its owner or target changes.
 */
function bind<Target extends FlowDefinition>(owner: AnyFlow, target: Target) {
  let current: PreparedFlow<Target> | undefined;
  const handle: PreparedFlow<Target> = {
    start: ((...args: InvocationArgs<Target>) => current?.start(...args)) as PreparedFlow<Target>["start"],
  };
  return {
    owner,
    target,
    handle,
    /**
     * ### connect
     *
     * @param defaults - The committed handlers for future calls.
     * @returns Cleanup that expires this binding without affecting live invocations.
     */
    connect(defaults?: InvocationOptions<Target>) {
      current = owner.prepare(target, defaults);
      return () => {
        current = undefined;
      };
    },
  };
}
