/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { isTerminated } from "@/functions/flowContext";

import type { NavigationState } from "@react-navigation/native";
import type { AnyFlow } from "@taeyoon0137/flow-core";

/**
 * ### routeOwners
 *
 * Resolves one immutable navigation snapshot. Existing keys retain their owner. A route
 * without an explicit owner inherits from its neighbor or enclosing route ([ACT-1]).
 *
 * @param state - A navigator and its descendants.
 * @param owners - Previously committed owners, keyed by route.
 * @param containers - Released wrappers kept for a live descendant.
 * @param foreignFlow - Fallback for routes with no other owner.
 * @param navigatingFlow - The execution responsible for the current navigation request.
 * @returns The owners of all reachable live routes.
 */
export function routeOwners(
  state: NavigationState,
  owners: ReadonlyMap<string, AnyFlow>,
  containers: ReadonlySet<string>,
  foreignFlow: AnyFlow | null,
  navigatingFlow?: AnyFlow,
): Map<string, AnyFlow> {
  const next = new Map<string, AnyFlow>();
  /**
   * ### visit
   *
   * Records existing owners before assigning unclaimed routes in navigation order ([ACT-1]).
   *
   * @param routes - Sibling routes in one navigator.
   * @param holder - Owner of the enclosing navigator or the fallback at the root.
   */
  const visit = (routes: NavigationState["routes"], holder: AnyFlow | null) => {
    let previous = holder;
    for (const route of routes) {
      const owner: AnyFlow | null = containers.has(route.key)
        ? foreignFlow
        : (owners.get(route.key) ?? navigatingFlow ?? previous);
      if (owner && !isTerminated(owner)) next.set(route.key, owner);
      if (route.state?.routes) visit(route.state.routes as NavigationState["routes"], owner);
      previous = owner;
    }
  };
  visit(state.routes, foreignFlow);
  return next;
}
