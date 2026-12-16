/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { NavigationAction, NavigationContainerRefWithCurrent } from "@react-navigation/native";
import type { AnyFlow, ApplicationFlowClass, FlowRuntimeOptions } from "@taeyoon0137/flow-core";
import type { RootStackParamList } from "@/types";
import type { FlowNavigation } from "../Flow";

/**
 * ### NavigationHostInterface
 *
 * The host operations used by the connected container, hooks and Flows.
 */
export interface NavigationHostInterface {
  /**
   * ### navigationRef
   *
   * The container's navigation, which the component passes to the container as its `ref`.
   */
  readonly navigationRef: NavigationContainerRefWithCurrent<RootStackParamList>;

  /**
   * ### setCallbacks
   *
   * Makes `callbacks` the ones the runtime calls from now on.
   *
   * @param callbacks - Where errors and the end of the application go. An omitted callback is
   *   removed, so the runtime's default applies.
   * @param callbacks.onError - Hears of each error thrown by a Flow's code.
   * @param callbacks.onApplicationTerminated - Hears of the failure that ends the application.
   */
  setCallbacks(callbacks: Pick<FlowRuntimeOptions, "onError" | "onApplicationTerminated">): void;

  /**
   * ### start
   *
   * Invokes the ApplicationFlow, once per host.
   *
   * @param application - The Flow class the application starts with.
   */
  start(application: ApplicationFlowClass): void;

  /**
   * ### handleLink
   *
   * Gives the active root first refusal of a native URL.
   *
   * @param url - A link received by the container.
   * @param handler - The application's URL policy.
   * @returns Whether the URL was consumed.
   */
  handleLink(url: string, handler: LinkHandler): boolean;

  /**
   * ### dispose
   *
   * Releases this container's execution tree and pending changes on unmount ([FLOW-10]).
   */
  dispose(): void;

  /**
   * ### navigationFor
   *
   * The navigation of `flow`, with every route change made on its behalf.
   *
   * @param flow - The execution that navigates.
   * @returns The navigation bound to `flow`.
   */
  navigationFor(flow: AnyFlow): FlowNavigation;

  /**
   * ### ownerOf
   *
   * The Flow Execution a route belongs to.
   *
   * @param key - The route's key.
   * @returns The execution, or `null` when the application has ended or the route is not in the
   *   navigation state yet.
   */
  ownerOf(key: string): AnyFlow | null;

  /**
   * ### waitForRoute
   *
   * Prepares a ForeignFlow Execution for the next route without an owner.
   *
   * @param foreignFlow - The ForeignFlow Execution whose entry point is running.
   * @returns A wait for the first route, or nothing for an ordinary invocation.
   */
  waitForRoute(foreignFlow: AnyFlow): Promise<void> | undefined;

  /**
   * ### handleReady
   *
   * Records the state the container became ready with and makes the held route changes.
   */
  handleReady(): void;

  /**
   * ### handleStateChange
   *
   * Brings the record of routes up to date after the navigation state changed.
   */
  handleStateChange(): void;

  /**
   * ### resumeRemoval
   *
   * Lets the host finish removing released routes without prompting the user.
   *
   * @param action - The action intercepted by the screen's guard.
   * @returns Whether the host resumed its own removal.
   */
  resumeRemoval(action: NavigationAction): boolean;
}

/**
 * ### LinkHandler
 *
 * A native URL handler. Return true to consume a link, including an invalid Flow-only URL.
 *
 * @typeParam Root - The ApplicationFlow class.
 * @param url - The original URL, before the router parses it.
 * @param application - The current ApplicationFlow Execution ([COMP-16]).
 * @returns Whether to stop routing this URL.
 */
export type LinkHandler<Root extends ApplicationFlowClass = ApplicationFlowClass> = (
  url: string,
  application: Root["prototype"],
) => boolean;

/**
 * ### HeldRouteChange
 *
 * A route change a Flow requested before the container was ready.
 */
export interface HeldRouteChange {
  /**
   * ### flow
   *
   * The Flow Execution that requested it, whose new routes belong to it.
   */
  readonly flow: AnyFlow;

  /**
   * ### holdKey
   *
   * The key of the view that keeps `flow` live until the change is made ([FLOW-10]).
   */
  readonly holdKey: string;

  /**
   * ### change
   *
   * The call into react-navigation that changes the routes.
   */
  readonly change: () => void;
}
