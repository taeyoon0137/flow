/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createStaticNavigation } from "@react-navigation/native";

import { ConnectedNavigationContainer } from "@/components";

import type { NavigationContainer } from "@react-navigation/native";
import type { ApplicationFlowClass } from "@taeyoon0137/flow-core";
import type { ComponentType, ReactElement } from "react";
import type {
  FlowNavigationProps,
  NavigationContainerLikeProps,
  RootNavigationContainerProps,
  StaticContainerProps,
  StaticNavigator,
} from "./createFlowNavigation.type";

/**
 * ### createFlowNavigation
 *
 * Creates the root container for a static navigator and connects it to the Flows.
 *
 * @param navigator - A static navigator with the application's routes and Feature groups.
 * @returns The connected container, with React Navigation's static linking options.
 * @example
 * const Navigation = createFlowNavigation(AppStack);
 */
export function createFlowNavigation(
  navigator: StaticNavigator,
): <Root extends ApplicationFlowClass>(props: FlowNavigationProps<StaticContainerProps, Root>) => ReactElement | null;

/**
 * ### createFlowNavigation
 *
 * Connects react-navigation's `NavigationContainer` to the Flows. Render the component it returns
 * at the root of the application, with the application's navigators inside it as children. It
 * passes through the props of `NavigationContainer`, including `linking` typed against
 * the registered root routes. It invokes `application` when it
 * first mounts ([FLOW-18]), and from then on keeps the routes and the Flow Executions in step.
 *
 * @param Container - react-navigation's `NavigationContainer`.
 * @returns The container connected to the Flows, to render once at the root of the application.
 * @example
 * const Navigation = createFlowNavigation(NavigationContainer);
 *
 * const App = () => {
 *   return (
 *     <Navigation application={ApplicationFlow}>
 *       <RootStack />
 *     </Navigation>
 *   );
 * };
 *
 * export default App;
 */
export function createFlowNavigation(
  Container: typeof NavigationContainer,
): <Root extends ApplicationFlowClass>(
  props: FlowNavigationProps<RootNavigationContainerProps, Root>,
) => ReactElement | null;

/**
 * ### createFlowNavigation
 *
 * Connects a navigation container to the Flows: the component `createStaticNavigation` returns,
 * or any component that takes the props and ref of `NavigationContainer`. Render the component it
 * returns at the root of the application in its place. That component takes the container's
 * props, `linking` included, and passes them on. It invokes `application` when it first mounts
 * ([FLOW-18]), and from then on keeps the routes and the Flow Executions in step: each route
 * belongs to the execution that opened it, leaving the last route of an execution that emitted
 * nothing cancels it, a failure removes the routes of the failed executions, and a Restart returns
 * the container to its initial state.
 *
 * @typeParam Props - The props of the container.
 * @param Container - The navigation container to wrap. It receives the props given to the
 *   returned component, except the Flows' own, and the Flows' `ref`, `onReady` and
 *   `onStateChange`.
 * @returns The container connected to the Flows, to render once at the root of the application.
 * @example
 * const RootNavigation = createStaticNavigation(RootStack);
 * const Navigation = createFlowNavigation(RootNavigation);
 *
 * const App = () => {
 *   return <Navigation application={ApplicationFlow} />;
 * };
 *
 * export default App;
 */
export function createFlowNavigation<Props extends NavigationContainerLikeProps>(
  Container: ComponentType<Props>,
): <Root extends ApplicationFlowClass>(props: FlowNavigationProps<Props, Root>) => ReactElement | null;

/**
 * ### createFlowNavigation
 *
 * Connects a static or dynamic container to the same Flow runtime.
 *
 * @param navigation - A static navigator or a component that owns the root ref.
 * @returns A component that starts one ApplicationFlow per mount ([FLOW-18]).
 */
export function createFlowNavigation(
  navigation: StaticNavigator | ComponentType<NavigationContainerLikeProps> | typeof NavigationContainer,
): <Root extends ApplicationFlowClass>(
  props: FlowNavigationProps<NavigationContainerLikeProps, Root>,
) => ReactElement | null {
  // `NavigationContainer` is generic, so TypeScript does not match it to one props type; it takes
  // the same props as any other container.
  const Wrapped = (
    "getComponent" in navigation && "config" in navigation ? createStaticNavigation(navigation) : navigation
  ) as ComponentType<NavigationContainerLikeProps>;

  return (props) => <ConnectedNavigationContainer container={Wrapped} options={props} />;
}
