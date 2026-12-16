/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { StackActions } from "@react-navigation/native";

import type { NavigationContainerRefWithCurrent } from "@react-navigation/native";
import type { FlowNavigation } from "@/classes";
import type { RootStackParamList } from "@/types";

/**
 * ### bindNavigation
 *
 * Binds route mutations to their requesting Flow. The router decides which keys to reuse.
 *
 * @param ref - The root container.
 * @param change - Runs a mutation within the owning execution, or queues it until ready.
 * @returns A stable navigation object with typed root stack operations.
 */
export function bindNavigation(
  ref: NavigationContainerRefWithCurrent<RootStackParamList>,
  change: (operation: () => void) => void,
): FlowNavigation {
  /**
   * ### wrap
   *
   * Keeps the original navigation method's overloads and parameter list.
   *
   * @typeParam Args - The arguments of the underlying route mutation.
   * @param method - A method already bound by createNavigationContainerRef.
   * @returns A deferred route mutation.
   */
  const wrap =
    <Args extends unknown[]>(method: (...args: Args) => void) =>
    (...args: Args) =>
      change(() => method(...args));

  // The underlying container may be replaced. Never capture its current instance in the bound object.
  const { current: _current, ...methods } = ref;

  return {
    ...methods,
    /**
     * ### getRootState
     *
     * Reads only the connected navigator, including during forced recovery ([ACT-10]).
     *
     * @returns The current tree, or undefined until the container is ready.
     */
    getRootState: () => (ref.isReady() ? ref.getRootState() : undefined),
    /**
     * ### getCurrentRoute
     *
     * Resolves the focused route against the live navigation tree.
     *
     * @returns The focused route, or undefined while the container is unavailable.
     */
    getCurrentRoute: () => (ref.isReady() ? ref.getCurrentRoute() : undefined),
    navigate: wrap(ref.navigate) as typeof ref.navigate,
    navigateDeprecated: wrap(ref.navigateDeprecated) as typeof ref.navigateDeprecated,
    goBack: wrap(ref.goBack),
    preload: wrap(ref.preload),
    setParams: wrap(ref.setParams),
    replaceParams: wrap(ref.replaceParams),
    reset: wrap(ref.reset),
    resetRoot: wrap(ref.resetRoot),
    dispatch: wrap(ref.dispatch),
    /**
     * ### push
     *
     * Requests a new stack entry on behalf of the bound execution.
     *
     * @param name - Destination screen in the root stack.
     * @param params - Route parameters accepted by that screen.
     */
    push: (name: string, params?: object) => change(() => ref.dispatch(StackActions.push(name, params))),
    /**
     * ### replace
     *
     * Asks the stack to replace its active entry on behalf of the bound execution.
     *
     * @param name - Destination screen in the root stack.
     * @param params - Route parameters accepted by that screen.
     */
    replace: (name: string, params?: object) => change(() => ref.dispatch(StackActions.replace(name, params))),
  };
}
