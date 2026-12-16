/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { NavigationState, PartialState } from "@react-navigation/native";

/**
 * ### withoutRoutes
 *
 * `state` without the routes keyed in `keys`, at any depth, or `undefined` when none is left. A
 * navigator left empty loses its state, so it starts again from its initial route. Focus stays on
 * the focused route when it is kept, and moves to the last route otherwise.
 *
 * @param state - The navigation state of a navigator.
 * @param keys - The keys of the routes to remove.
 * @param containers - Records wrappers that other executions still need ([ACT-1], [ACT-9]).
 * @returns The state without those routes, or `undefined` when no route is left.
 */
export function withoutRoutes(
  state: NavigationState,
  keys: ReadonlySet<string>,
  containers: Set<string>,
): NavigationState | undefined {
  const routes = state.routes.flatMap((route) => {
    const nested = route.state as NavigationState | undefined;
    const remaining = nested?.routes ? withoutRoutes(nested, keys, containers) : undefined;
    if (keys.has(route.key)) {
      if (!remaining) return [];
      containers.add(route.key);
    }
    return [nested?.routes ? { ...route, state: remaining } : route];
  });
  if (routes.length === 0) return undefined;
  const focused = state.routes[state.index]?.key;
  const index = routes.findIndex((route) => route.key === focused);
  /**
   * ### kept
   *
   * Leaves out the entries that refer to a removed route: tab navigators keep a history and stacks
   * keep preloaded routes, both of which refer to routes by key.
   *
   * @typeParam Entry - An entry of a history or of preloaded routes.
   * @param entries - The entries to filter.
   * @returns The entries that do not refer to a removed route.
   */
  const kept = <Entry>(entries: readonly Entry[]): Entry[] =>
    entries.filter((entry) => !isKeyed(entry) || !keys.has(entry.key) || containers.has(entry.key));
  const preloaded = "preloadedRoutes" in state && Array.isArray(state.preloadedRoutes) ? state.preloadedRoutes : null;
  return {
    ...state,
    routes,
    index: index === -1 ? routes.length - 1 : index,
    ...(state.history ? { history: kept(state.history) } : {}),
    ...(preloaded ? { preloadedRoutes: kept(preloaded) } : {}),
  };
}

/**
 * ### withoutKeys
 *
 * `state` without its keys, so that react-navigation gives every route a new key when it is
 * restored: a screen rendered again for it is mounted anew and reads its Flow again.
 *
 * @param state - The navigation state of a navigator.
 * @returns The same routes, with their params and nested states, and the same focus.
 */
export function withoutKeys(state: NavigationState): PartialState<NavigationState> {
  return {
    index: state.index,
    routes: state.routes.map(({ name, params, state: nested }) => ({
      name,
      params,
      ...(nested ? { state: withoutKeys(nested as NavigationState) } : {}),
    })),
  };
}

/**
 * ### containsRoute
 *
 * Checks whether an attempted reset retained a route that should have been removed.
 *
 * @param state - Current navigation tree.
 * @param keys - Released route keys.
 * @returns Whether a released key remains at any level.
 */
export function containsRoute(state: NavigationState, keys: ReadonlySet<string>): boolean {
  return state.routes.some(
    (route) => keys.has(route.key) || (route.state?.routes && containsRoute(route.state as NavigationState, keys)),
  );
}

/**
 * ### isKeyed
 *
 * Whether `entry` refers to a route by key.
 *
 * @param entry - An entry of a history or of preloaded routes; its shape is not typed.
 * @returns `true` when it is an object with a string `key`.
 */
function isKeyed(entry: unknown): entry is Pick<NavigationState, "key"> {
  return typeof entry === "object" && entry !== null && "key" in entry && typeof entry.key === "string";
}
