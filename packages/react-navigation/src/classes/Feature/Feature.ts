/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createElement } from "react";

import { Feature as CoreFeature, Flow as CoreFlow, FlowContractError } from "@taeyoon0137/flow-core";

import { useFlow } from "@/hooks";

import type { FlowClass } from "@taeyoon0137/flow-core";
import type { ComponentType } from "react";
import type { CheckedFlows, CheckedScreens, RegisteredFeature } from "./Feature.type";

/**
 * ### Feature
 *
 * A set of Flows ([FEAT-1]) that can also be used as a React Navigation static group.
 * Route registration does not start a Flow or assign an owner to a route ([FEAT-4]).
 */
abstract class Feature extends CoreFeature {
  /**
   * ### from
   *
   * Collects screens from each Flow and keeps their export names, options and links.
   * Ordinary screens outside a Flow can be included for startup or incremental adoption.
   * Every exported screen needs a matching ScreenParams entry in its type file.
   *
   * @typeParam Flows - Public Flow classes with their own screen barrels.
   * @typeParam Screens - Ordinary screens without a fixed owner.
   * @param flows - The Feature's Flow barrel.
   * @param ordinaryScreens - A separate barrel for initial or existing screens.
   * @returns The public entry points and a group for React Navigation's static API.
   * @throws FlowContractError for a duplicate route, an invalid export or a reserved Flow name.
   * @example
   * import * as flows from "./flows";
   *
   * type JournalFlows = typeof flows;
   *
   * // Module augmentation
   * declare module "@taeyoon0137/flow-react-navigation" {
   *   interface FlowList extends JournalFlows {}
   * }
   *
   * const JournalFeature = Feature.from(flows);
   *
   * export default JournalFeature;
   */
  static from<
    const Flows extends Record<string, FlowClass> & CheckedFlows<Flows>,
    const Screens extends Record<string, unknown> & CheckedScreens<Screens> = Record<never, never>,
  >(flows: Flows, ordinaryScreens?: Screens): RegisteredFeature<Flows, Screens> {
    const screens: Record<string, unknown> = Object.create(null);

    /**
     * ### register
     *
     * Binds a screen once per group. Its owner is resolved separately on every render ([ACT-1]).
     *
     * @param name - The route name exported by the screen barrel.
     * @param component - The React component and its static settings.
     * @param owner - The expected Flow for a screen declared by a Flow.
     * @throws FlowContractError for duplicate route names or invalid components.
     */
    const register = (name: string, component: unknown, owner?: FlowClass) => {
      if (name in screens) throw new FlowContractError(`Duplicate screen "${name}" in this Feature.`);
      if (
        (typeof component !== "function" && (typeof component !== "object" || component === null)) ||
        Feature.isFlow(component)
      ) {
        throw new FlowContractError(`Export a screen component for "${name}".`);
      }
      screens[name] = {
        screen: owner
          ? Feature.bindScreen(owner, component as ComponentType<{ flow: FlowClass["prototype"] }>, name)
          : component,
        ...("options" in component && { options: component.options }),
        ...("linking" in component && { linking: component.linking }),
      };
    };

    for (const [key, flow] of Object.entries(flows)) {
      if (key === "screens") {
        throw new FlowContractError("The Flow export 'screens' conflicts with the group's screen configuration.");
      }
      if (!Feature.isFlow(flow)) {
        throw new FlowContractError(`Expected a Flow class for "${key}". Pass ordinary screens separately.`);
      }
      if ("screens" in flow && flow.screens) {
        for (const [name, component] of Object.entries(flow.screens)) register(name, component, flow);
      }
    }
    if (ordinaryScreens) {
      for (const [name, component] of Object.entries(ordinaryScreens)) register(name, component);
    }

    return { ...flows, screens } as RegisteredFeature<Flows, Screens>;
  }

  /**
   * ### isFlow
   *
   * Checks the prototype chain without relying on class names after minification.
   *
   * @param value - A Flow or screen export.
   * @returns Whether the export inherits from Flow.
   */
  private static isFlow(value: unknown): boolean {
    return typeof value === "function" && value.prototype instanceof CoreFlow;
  }

  /**
   * ### bindScreen
   *
   * Keeps the execution out of serializable route params and checks its class through useFlow.
   *
   * @param owner - The Flow class declaring the screen.
   * @param component - The screen to render with the active execution.
   * @param name - The route name for React DevTools.
   * @returns A stable component for the static navigator.
   */
  private static bindScreen(
    owner: FlowClass,
    component: ComponentType<{ flow: FlowClass["prototype"] }>,
    name: string,
  ) {
    /**
     * ### FlowScreen
     *
     * Reads the execution belonging to this particular route.
     *
     * @param props - React Navigation's screen props.
     * @returns The screen with the verified owner.
     */
    const FlowScreen = (props: object) => createElement(component, { ...props, flow: useFlow(owner) });
    FlowScreen.displayName = `FlowScreen(${name})`;
    return FlowScreen;
  }
}

export default Feature;
