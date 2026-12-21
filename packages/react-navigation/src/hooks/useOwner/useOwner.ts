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

import type { AnyFlow, FlowDefinition } from "@taeyoon0137/flow-core";

/**
 * ### useOwner
 *
 * The Flow Execution that opened the screen or that it inherited from a neighboring or
 * enclosing route ([ACT-1]). Screens without either owner belong to `ForeignFlow`.
 *
 * @param expected - The Flow whose execution must own the screen. Omitted, any owner is accepted.
 * @returns The owning execution.
 * @throws FlowContractError when the screen belongs to another Flow than `expected`, or to none:
 *   the application has ended, or the screen's route is not in the navigation state yet.
 */
export function useOwner(expected?: FlowDefinition): AnyFlow {
  const host = useContext(NavigationHostContext);
  if (!host) {
    throw new FlowContractError("Render the screen inside the component returned by createFlowNavigation.");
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
      `The screen "${route.name}" has no owning Flow: the application has ended, or the screen's route is not in the navigation state yet.`,
    );
  }
  if (expected && flow.definition !== expected) {
    throw new FlowContractError(
      `The screen "${route.name}" belongs to ${flow.name}. Start the expected Flow before opening this screen. For a direct URL, route it through onLink.`,
    );
  }
  return flow;
}
