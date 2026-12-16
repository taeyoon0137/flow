/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useContext } from "react";

import { useNavigation, useRoute } from "@react-navigation/native";
import { FlowContractError } from "@taeyoon0137/flow-core";

import { NavigationHostContext } from "@/contexts";

import type { FlowClass } from "@taeyoon0137/flow-core";

/**
 * ### useFlow
 *
 * The Flow Execution that opened the screen or that it inherited from a neighboring or
 * enclosing route. Screens without either owner belong to `ForeignFlow`. Use the execution to
 * emit outcomes and invoke other Flows from the screen.
 *
 * @typeParam Class - The Flow class the screen belongs to.
 * @param flowClass - The Flow class whose execution opened the screen, or a class it extends.
 * @returns The Flow Execution, typed as an instance of `flowClass`.
 * @throws FlowContractError when the screen belongs to a Flow of another class, or to none: the
 *   application has ended, or the screen's route is not in the navigation state yet.
 * @example
 * const LegacySignInScreen = () => {
 *   const foreignFlow = useFlow(ForeignFlow);
 *   const signIn = () => foreignFlow.invoke(SignInFlow, {
 *     onFailed: [Failure.Cancelled.handle(() => {})],
 *   });
 *   return <Button title="Sign in" onPress={signIn} />;
 * };
 */
export function useFlow<Class extends FlowClass>(flowClass: Class): Class["prototype"] {
  const host = useContext(NavigationHostContext);
  if (!host) {
    throw new FlowContractError(
      "useFlow was called outside the component createFlowNavigation returns; render the screen inside it.",
    );
  }
  const route = useRoute();
  const navigation = useNavigation();
  let flow = host.ownerOf(route.key);
  // A nested navigator can render its first screen before its state is visible to the root.
  // Walk up to an already mounted route without attaching views during React render ([ACT-1]).
  let child = navigation;
  while (!flow) {
    const parent = child.getParent<typeof navigation | undefined>();
    if (!parent) break;
    const state = parent.getState();
    const navigatorKey = child.getState()?.key;
    if (!state || !navigatorKey) break;
    const enclosing = state.routes.find((item) => item.state?.key === navigatorKey) ?? state.routes[state.index];
    if (!enclosing || (enclosing.state?.key && enclosing.state.key !== navigatorKey)) break;
    flow = host.ownerOf(enclosing.key);
    child = parent;
  }
  if (!flow) {
    throw new FlowContractError(
      `The screen "${route.name}" called useFlow but belongs to no Flow: the application has ended, or the screen's route is not in the navigation state yet.`,
    );
  }
  // `instanceof` needs a constructor type, and a Flow class is typed by its prototype because its
  // constructor is protected; this is the same test.
  if (!Object.prototype.isPrototypeOf.call(flowClass.prototype, flow)) {
    throw new FlowContractError(
      `The screen "${route.name}" belongs to ${flow.name}. Invoke the expected Flow before opening this screen. For a direct URL, route it through onLink.`,
    );
  }
  // `flow` is an instance of `flowClass`, checked above.
  return flow as Class["prototype"];
}
