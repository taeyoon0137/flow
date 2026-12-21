/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createNavigationContainerRef } from "@react-navigation/native";
import { Failure, FlowContractError, FlowRuntime, ReleasedError } from "@taeyoon0137/flow-core";

import { bindNavigation, containsRoute, routeOwners, withoutKeys, withoutRoutes } from "./functions";

import { contextFor, contexts, isTerminated } from "@/functions/flowContext";

import type { NavigationState, PartialState } from "@react-navigation/native";
import type { AnyFlow, ApplicationFlow, FlowRuntimeOptions, ViewHost } from "@taeyoon0137/flow-core";
import type { ForeignFlow } from "@/functions";
import type { FlowNavigation, RootStackParamList } from "@/types";
import type { HeldRouteChange, LinkHandler, NavigationHostInterface } from "./NavigationHost.type";

/**
 * ### NavigationHost
 *
 * Connects one react-navigation container to the Flows:
 *
 * - Each route belongs to one Flow Execution ([ACT-1]): the one that opened it through
 *   `navigation`. A route the user opens from a screen with react-navigation directly belongs
 *   to the route before it in the same navigator, or else to the route that holds the navigator.
 *   A route that takes no Flow from any of these belongs to the live ForeignFlow Execution, which
 *   the ApplicationFlow Execution starts when none is live ([FLOW-18]). A route's Flow is fixed
 *   when the route first appears.
 * - Every route keeps its Flow Execution live while it is in the navigation state ([ACT-6],
 *   [FLOW-10]). A route that leaves, by the back button, a gesture, or code, is reported, so an
 *   execution left with nothing that keeps it live terminates, and one that never emitted an
 *   outcome counts as cancelled ([FLOW-14]).
 * - A release removes an execution's routes ([FLOW-13], [ACT-9], [ACT-10]). If the router
 *   prevents removal, the host restores the retained routes before applying new navigation.
 *   A Restart returns the container to its initial state ([COMP-10]).
 */
class NavigationHost implements ViewHost, NavigationHostInterface {
  /**
   * ### of
   *
   * The host of the runtime that created a Flow.
   *
   * @param flow - Any Flow Execution, live or terminated.
   * @returns The host `flow`'s runtime belongs to.
   * @throws FlowContractError when that runtime was not created by the component
   *   `createFlowNavigation` returns.
   */
  static of(flow: AnyFlow): NavigationHost {
    const host = NavigationHost.hosts.get(FlowRuntime.of(flow));
    if (!host) {
      throw new FlowContractError(
        `${flow.name} used navigation, but its runtime does not come from createFlowNavigation; start the application with the component createFlowNavigation returns.`,
      );
    }
    return host;
  }

  /**
   * ### hosts
   *
   * The host of each runtime, so that a Flow Execution finds the host through its runtime.
   */
  private static readonly hosts = new WeakMap<FlowRuntime, NavigationHost>();

  /**
   * ### navigationRef
   *
   * Routes changes through the root navigator that belongs to this host.
   */
  readonly navigationRef = createNavigationContainerRef<RootStackParamList>();

  /**
   * ### runtime
   *
   * The runtime of the application's Flows.
   */
  private readonly runtime: FlowRuntime;

  /**
   * ### runtimeOptions
   *
   * The options the runtime keeps and reads its callbacks from each time it needs them; `setCallbacks`
   * puts the latest ones there.
   */
  private readonly runtimeOptions: FlowRuntimeOptions;

  /**
   * ### foreignFlowDefinition
   *
   * `ForeignFlow`, started for the routes no Flow opened.
   */
  private readonly foreignFlowDefinition: typeof ForeignFlow;

  /**
   * ### owners
   *
   * Ownership committed by navigation changes. Rendering only reads this record ([ACT-1]).
   */
  private owners = new Map<string, AnyFlow>();

  /**
   * ### containers
   *
   * Released navigators retained solely for screens of other live executions.
   */
  private containers = new Set<string>();

  /**
   * ### foreignFlow
   *
   * A ForeignFlow is ready before its first route renders.
   */
  private foreignFlow: AnyFlow | null = null;

  /**
   * ### preparingForeignFlow
   *
   * Distinguishes the host's pending fallback from an ordinary start of ForeignFlow.
   */
  private preparingForeignFlow = false;

  /**
   * ### firstRoute
   *
   * Releases the initial wait once a route keeps the ForeignFlow alive ([ACT-6]).
   */
  private firstRoute?: () => void;

  /**
   * ### navigations
   *
   * The navigation of each Flow Execution that has read `navigation`.
   */
  private readonly navigations = new WeakMap<AnyFlow, FlowNavigation>();

  /**
   * ### held
   *
   * Route changes the Flows requested before the container was ready, in order.
   */
  private held: HeldRouteChange[] = [];

  /**
   * ### initialState
   *
   * The state the container became ready with, without its keys, to return to as new routes.
   */
  private initialState: PartialState<NavigationState> | undefined;

  /**
   * ### removalTarget
   *
   * Identifies the host's own reset during synchronous removal checks ([ACT-10], [COMP-10]).
   */
  private removalTarget?: NavigationState | PartialState<NavigationState>;

  /**
   * ### recovering
   *
   * State of a replacement container while a blocked programmatic release is being committed.
   */
  private recovering?: NavigationState | PartialState<NavigationState>;

  /**
   * ### started
   *
   * Whether the ApplicationFlow has been started; React may mount the container twice.
   */
  private started = false;

  /**
   * ### holdSequence
   *
   * Numbers the views that hold Flow Executions live while their route changes are held.
   */
  private holdSequence = 0;

  /**
   * ### remount
   *
   * Restores a fresh container when an existing navigation guard vetoes forced removal.
   *
   * @param state - The routes that remain reachable after the release.
   */
  private readonly remount: (state: NavigationState | PartialState<NavigationState>) => void;

  /**
   * ### constructor
   *
   * Creates the host of one container, with the runtime of the application's Flows.
   *
   * @param foreignFlowDefinition - `ForeignFlow`. It is passed in rather than imported: `ForeignFlow`
   *   finds its host through `NavigationHost.of`, so importing it here would make the modules import
   *   each other.
   * @param remount - Restores only the retained routes if the router vetoed forced removal.
   */
  constructor(
    foreignFlowDefinition: typeof ForeignFlow,
    remount: (state: NavigationState | PartialState<NavigationState>) => void,
  ) {
    this.foreignFlowDefinition = foreignFlowDefinition;
    this.remount = remount;
    this.runtimeOptions = { host: this };
    this.runtime = new FlowRuntime(this.runtimeOptions);
    NavigationHost.hosts.set(this.runtime, this);
  }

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
  setCallbacks(callbacks: Pick<FlowRuntimeOptions, "onError" | "onApplicationTerminated">): void {
    Object.assign(this.runtimeOptions, callbacks);
  }

  /**
   * ### start
   *
   * Starts the ApplicationFlow, once per host, even when React mounts the container twice.
   *
   * @param application - The ApplicationFlow the application starts with. Later calls ignore it.
   */
  start(application: ApplicationFlow): void {
    if (this.started) return;
    this.started = true;
    this.runtime.start(application);
    this.prepareForeignFlow();
  }

  /**
   * ### handleLink
   *
   * Sends a URL to the current ApplicationFlow before it can open an internal route ([COMP-16]).
   *
   * @param url - The URL to handle.
   * @param handler - The app's mapping from URLs to invocations.
   * @returns Whether to suppress navigation, including when the application has ended.
   */
  handleLink(url: string, handler: LinkHandler): boolean {
    const root = this.runtime.rootFlow;
    if (!root || isTerminated(root)) return true;
    try {
      // The handler is typed against the application the container was given; the root is that one.
      return handler(url, contextFor(root));
    } catch (error) {
      this.runtime.reportError(error, root);
      return true;
    }
  }

  /**
   * ### dispose
   *
   * Releases subscriptions and pending navigation when the container unmounts ([FLOW-10]).
   */
  dispose(): void {
    this.held = [];
    this.owners.clear();
    this.containers.clear();
    this.firstRoute?.();
    this.foreignFlow = null;
    this.initialState = undefined;
    this.recovering = undefined;
    this.runtime.dispose();
  }

  /**
   * ### navigationFor
   *
   * The navigation of `flow`: the container's, with every route change made on its behalf.
   *
   * @param flow - The execution that navigates.
   * @returns The navigation bound to `flow`, created on the first call and reused after.
   */
  navigationFor(flow: AnyFlow): FlowNavigation {
    let navigation = this.navigations.get(flow);
    if (!navigation) {
      navigation = bindNavigation(this.navigationRef, (change) => this.changeRoutes(flow, change));
      this.navigations.set(flow, navigation);
    }
    return navigation;
  }

  /**
   * ### ownerOf
   *
   * Reads ownership without starting executions or attaching views during React render ([ACT-1]).
   *
   * @param key - The route's key.
   * @returns The owner, or `null` if the route is missing or its execution has ended.
   */
  ownerOf(key: string): AnyFlow | null {
    const known = this.containers.has(key) ? this.foreignFlow : this.owners.get(key);
    if (known) return isTerminated(known) ? null : known;
    if (!this.navigationRef.isReady()) return this.foreignFlow;
    const state = this.navigationRef.getRootState();
    return state ? (routeOwners(state, this.owners, this.containers, this.foreignFlow).get(key) ?? null) : null;
  }

  /**
   * ### waitForRoute
   *
   * Reserves the execution started by the host until the first unowned route arrives ([ACT-6]).
   *
   * @param foreignFlow - The execution offering to receive routes.
   * @returns A promise for the first attachment, or nothing for an ordinary start.
   */
  waitForRoute(foreignFlow: AnyFlow): Promise<void> | undefined {
    if (!this.preparingForeignFlow) return;
    this.foreignFlow = foreignFlow;
    return new Promise<void>((resolve) => {
      /**
       * ### finish
       *
       * Stops waiting when a route arrives or the pending execution terminates ([ACT-6]).
       */
      const finish = () => {
        if (this.firstRoute === finish) this.firstRoute = undefined;
        resolve();
      };
      this.firstRoute = finish;
    });
  }

  /**
   * ### handleReady
   *
   * Records the state the container became ready with, then makes the route changes held until
   * then. A held change that throws is a Crash of the Flow that requested it, as it would have
   * been had the container been ready ([FLOW-20]); the others are made all the same.
   */
  handleReady(): void {
    const state = this.navigationRef.getRootState();
    this.recovering = undefined;
    if (state) this.initialState ??= withoutKeys(state);
    this.reconcile();
    // A handler can cancel the remaining queued requests or replace the container ([ACT-10]).
    while (!this.recovering && this.navigationRef.isReady()) {
      const request = this.held.shift();
      if (!request) break;
      const { flow, holdKey, change } = request;
      try {
        if (!isTerminated(flow)) this.changeRoutes(flow, change);
      } catch (error) {
        if (!isTerminated(flow)) this.runtime.reportError(error, flow);
        if (!isTerminated(flow)) flow.fail(new Failure.Crashed(error));
      } finally {
        this.runtime.detachView(flow, holdKey);
      }
    }
  }

  /**
   * ### handleStateChange
   *
   * Brings the record of routes up to date after the navigation state changed.
   */
  handleStateChange(): void {
    this.reconcile();
  }

  /**
   * ### onTerminate
   *
   * Invalidates stale callbacks before running the entry cleanup ([ACT-10]).
   *
   * @param flow - The execution that ended.
   */
  onTerminate(flow: AnyFlow): void {
    if (flow === this.foreignFlow) {
      this.firstRoute?.();
      this.foreignFlow = null;
    }
    const context = contexts.get(flow);
    contexts.set(flow, null);
    context?.cleanup?.();
  }

  /**
   * ### releaseViews
   *
   * Removes the routes held at release time ([FLOW-13], [ACT-9], [ACT-10]). If a guard blocks
   * the reset, disconnects the old container before outcome handlers run. Navigation requested
   * by those handlers waits for the retained routes to mount.
   *
   * @param flow - The execution whose views the runtime released.
   */
  releaseViews(flow: AnyFlow): void {
    // The runtime has already let go of the views that held these changes.
    this.held = this.held.filter((change) => change.flow !== flow);
    const state = this.recovering ?? (this.navigationRef.isReady() ? this.navigationRef.getRootState() : undefined);
    if (state?.stale !== false) return;
    const keys = new Set(
      [...routeOwners(state, this.owners, this.containers, this.foreignFlow)]
        .filter(([, owner]) => owner === flow)
        .map(([key]) => key),
    );
    if (keys.size === 0) return;
    for (const key of this.containers) keys.add(key);
    const containers = new Set<string>();
    const next = withoutRoutes(state, keys, containers);
    this.containers = containers;
    const target = next ?? this.initialState;
    if (!target) return;
    for (const key of containers) keys.delete(key);
    this.commitRemoval(target, keys);
  }

  /**
   * ### isRemoving
   *
   * React Navigation copies the action for each guard but preserves its payload.
   *
   * @param action - The action seen by a beforeRemove listener.
   * @returns Whether this is the host's synchronous removal of released routes.
   */
  isRemoving(action: unknown): boolean {
    return (
      !!this.removalTarget &&
      typeof action === "object" &&
      action !== null &&
      "type" in action &&
      action.type === "RESET" &&
      "payload" in action &&
      action.payload === this.removalTarget
    );
  }

  /**
   * ### reset
   *
   * Returns the container to the state it had when it became ready ([COMP-10]).
   */
  reset(): void {
    this.owners.clear();
    this.containers.clear();
    this.foreignFlow = null;
    this.held = [];
    this.firstRoute = undefined;
    this.prepareForeignFlow();
    if (this.initialState && (this.recovering || this.navigationRef.isReady())) {
      const state = this.recovering ?? this.navigationRef.getRootState();
      const keys = new Set<string>();
      for (const route of state?.routes ?? []) {
        if (route.key) keys.add(route.key);
      }
      this.commitRemoval(this.initialState, keys);
      this.reconcile();
    }
  }

  /**
   * ### commitRemoval
   *
   * Normal back actions still honor removal guards. An execution already released by the
   * runtime cannot be restored by a guard ([ACT-10], [FLOW-13]). If reset was vetoed,
   * preserve the remaining route keys and queue subsequent actions until the next mount.
   *
   * @param target - The retained routes or the application's initial state.
   * @param removed - Keys that must no longer be reachable.
   */
  private commitRemoval(target: NavigationState | PartialState<NavigationState>, removed: ReadonlySet<string>): void {
    if (!this.recovering) {
      const previous = this.removalTarget;
      this.removalTarget = target;
      try {
        this.navigationRef.resetRoot(target);
      } finally {
        this.removalTarget = previous;
      }
      const committed = this.navigationRef.getRootState();
      if (!committed || !containsRoute(committed, removed)) return;
    }
    // Failure handlers must not observe routes the runtime has already released ([FLOW-13]).
    this.recovering = target;
    this.navigationRef.current = null;
    this.remount(target);
  }

  /**
   * ### changeRoutes
   *
   * Makes a route change on behalf of `flow`, whose new routes belong to it ([ACT-1]), or holds it
   * until the container is ready, keeping `flow` live meanwhile ([FLOW-10]).
   *
   * @param flow - The execution that navigates.
   * @param change - The call into react-navigation that changes the routes.
   * @throws ReleasedError once `flow` has terminated.
   */
  private changeRoutes(flow: AnyFlow, change: () => void): void {
    if (isTerminated(flow)) throw new ReleasedError(`${flow.name} has terminated; it can no longer navigate.`);
    if (this.recovering || !this.navigationRef.isReady()) {
      this.holdSequence += 1;
      const holdKey = `held:${this.holdSequence}`;
      this.runtime.attachView(flow, holdKey);
      this.held.push({ flow, holdKey, change });
      return;
    }
    // Routes opened since the last record, by a screen for instance, take their Flow first, so
    // that they do not become routes of `flow`.
    this.reconcile();
    // Detaching the last route can terminate the requester or restart the application ([COMP-10]).
    if (isTerminated(flow)) throw new ReleasedError(`${flow.name} has terminated; it can no longer navigate.`);
    change();
    if (!isTerminated(flow)) this.reconcile(flow);
  }

  /**
   * ### reconcile
   *
   * Attaches newly committed routes before detaching old ones so replacements keep owners live.
   *
   * @param navigatingFlow - The execution responsible for new routes, if any.
   */
  private reconcile(navigatingFlow?: AnyFlow): void {
    if (this.recovering) return;
    const state = this.navigationRef.isReady() ? this.navigationRef.getRootState() : undefined;
    if (!state) return;
    const previous = this.owners;
    const next = routeOwners(state, previous, this.containers, this.foreignFlow, navigatingFlow);
    this.owners = next;
    for (const key of this.containers) if (!next.has(key)) this.containers.delete(key);
    for (const [key, owner] of next) {
      if (previous.get(key) === owner) continue;
      this.runtime.attachView(owner, key);
      if (owner === this.foreignFlow) this.firstRoute?.();
    }
    for (const [key, owner] of previous) {
      // A cancellation handler can navigate and replace the snapshot again ([COMP-2]).
      if (this.owners.get(key) !== owner) this.runtime.detachView(owner, key);
    }
  }

  /**
   * ### prepareForeignFlow
   *
   * Waits for external routes outside React render, once per ForeignFlow Execution ([FLOW-18]).
   */
  private prepareForeignFlow(): void {
    const root = this.runtime.rootFlow;
    if (!root || isTerminated(root) || this.foreignFlow) return;
    this.preparingForeignFlow = true;
    try {
      root
        .prepare(this.foreignFlowDefinition, {
          onFailed: { Cancelled: () => this.prepareForeignFlow() },
        })
        .start();
    } finally {
      this.preparingForeignFlow = false;
    }
  }
}

export default NavigationHost;
