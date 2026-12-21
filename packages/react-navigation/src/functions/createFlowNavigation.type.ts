/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type {
  createStaticNavigation,
  InitialState,
  NavigationContainer,
  NavigationContainerRef,
  NavigationState,
} from "@react-navigation/native";
import type { ApplicationFlow, FlowRuntimeOptions } from "@taeyoon0137/flow-core";
import type { ComponentProps, Ref } from "react";
import type { LinkHandler } from "@/classes";
import type { FlowLinkingOptions } from "@/hooks";
import type { RootStackParamList } from "@/types";

/**
 * ### FlowNavigationProps
 *
 * Props of the component `createFlowNavigation` returns: those of the container it wraps, except
 * `ref`, and the Flows' own. `onLink` can consume native URLs before route matching.
 *
 * @typeParam Props - The props of the container it wraps.
 * @typeParam Root - The ApplicationFlow supplied to the container.
 */
export type FlowNavigationProps<
  Props extends NavigationContainerLikeProps,
  Root extends ApplicationFlow = ApplicationFlow,
> = Omit<Props, "ref"> &
  Pick<FlowRuntimeOptions, "onError" | "onApplicationTerminated"> & {
    /**
     * ### application
     *
     * The ApplicationFlow, started once when the component first mounts ([FLOW-18]).
     */
    readonly application: Root;

    /**
     * ### onLink
     *
     * Receives the URL and the context of the ApplicationFlow Execution. Return true for Flow-only
     * URLs. Return false to let the router handle a regular screen.
     */
    readonly onLink?: LinkHandler<NoInfer<Root>>;
  };

/**
 * ### NavigationContainerLikeProps
 *
 * The props of a navigation container that the Flows connect to: react-navigation's
 * `NavigationContainer`, or the component `createStaticNavigation` returns, which takes the same
 * props and ref.
 */
export interface NavigationContainerLikeProps {
  /**
   * ### initialState
   *
   * The navigation state restored before the container first reports its routes.
   */
  readonly initialState?: InitialState;

  /**
   * ### linking
   *
   * The URL source can be customized on either kind of navigation container.
   */
  readonly linking?: FlowLinkingOptions;

  /**
   * ### ref
   *
   * Receives the container's navigation, through which the Flows navigate and read the state.
   */
  // biome-ignore lint/suspicious/noExplicitAny: a container of any param list
  readonly ref?: Ref<NavigationContainerRef<any>>;

  /**
   * ### onReady
   *
   * Called once the container is ready, when its first routes are known.
   */
  readonly onReady?: () => void;

  /**
   * ### onStateChange
   *
   * Called on every change of the navigation state.
   *
   * @param state - The new navigation state; `undefined` when the container has none.
   */
  readonly onStateChange?: (state: Readonly<NavigationState> | undefined) => void;
}

/**
 * ### StaticNavigator
 *
 * The static tree accepted by the installed version of React Navigation.
 */
export type StaticNavigator = Parameters<typeof createStaticNavigation>[0];

/**
 * ### StaticContainerProps
 *
 * Preserves the static container's linking and navigation props.
 */
export type StaticContainerProps = ComponentProps<ReturnType<typeof createStaticNavigation>>;

/**
 * ### RootNavigationContainerProps
 *
 * Specializes React Navigation's generic container so linking uses the same root
 * routes and parameters as screens and Flows.
 */
export type RootNavigationContainerProps = Parameters<typeof NavigationContainer<RootStackParamList>>[0];
