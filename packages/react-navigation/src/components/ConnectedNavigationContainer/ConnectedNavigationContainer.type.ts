/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { InitialState } from "@react-navigation/native";
import type { ApplicationFlowClass } from "@taeyoon0137/flow-core";
import type { ComponentType } from "react";
import type { FlowNavigationProps, NavigationContainerLikeProps } from "@/functions";

/**
 * ### ConnectedNavigationContainerProps
 *
 * The selected navigator and the props supplied at the application root.
 *
 * @typeParam Root - The application class that types the link handler.
 */
export interface ConnectedNavigationContainerProps<Root extends ApplicationFlowClass> {
  /**
   * ### container
   *
   * The component that owns the navigation ref.
   */
  readonly container: ComponentType<NavigationContainerLikeProps>;

  /**
   * ### options
   *
   * The application's Flow callbacks and React Navigation props.
   */
  readonly options: FlowNavigationProps<NavigationContainerLikeProps, Root>;
}

/**
 * ### ContainerReplacement
 *
 * Restores a container whose previous navigator blocked the removal of released routes.
 */
export interface ContainerReplacement {
  /**
   * ### key
   *
   * A new React key for each forced remount.
   */
  readonly key: number;

  /**
   * ### state
   *
   * The routes retained after the release.
   */
  readonly state: InitialState;
}
