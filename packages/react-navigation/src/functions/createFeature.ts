/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createElement } from "react";

import { NavigationContext } from "@react-navigation/native";
import { FlowContractError, isFlow } from "@taeyoon0137/flow-core";

import { ConnectedFlowScreen } from "@/components";
import { useOwner, useScreenNavigation } from "@/hooks";

import { contexts } from "./flowContext";

import type { FlowDefinition } from "@taeyoon0137/flow-core";
import type { ComponentType } from "react";
import type { CheckedScreens, RegisteredFeature } from "./createFeature.type";

/**
 * ### createFeature
 *
 * Creates a set of Flows ([FEAT-1]) that can also be used as a React Navigation static group.
 * Route registration does not start a Flow or assign an owner to a route ([FEAT-4]).
 *
 * Collects screens from each Flow and keeps their export names, options and links.
 * Ordinary screens outside a Flow can be included for startup or incremental adoption.
 * Flow screens share their declared route inputs with the navigator.
 *
 * @typeParam Flows - Public Flows with their own screen barrels.
 * @typeParam Screens - Ordinary screens without a fixed owner.
 * @param definition - The Feature's contents.
 * @param definition.flows - The Feature's Flow barrel.
 * @param definition.screens - A separate barrel for initial or existing screens.
 * @returns The public entry points and a group for React Navigation's static API.
 * @throws FlowContractError for a duplicate route, an invalid export or a reserved Flow name.
 * @example
 * import * as flows from "./flows";
 *
 * const JournalFeature = createFeature({ flows });
 *
 * export default JournalFeature;
 */
export function createFeature<
  const Flows extends Record<string, FlowDefinition>,
  const Screens extends Record<string, unknown> & CheckedScreens<Screens> = Record<never, never>,
>(definition: { readonly flows: Flows; readonly screens?: Screens }): RegisteredFeature<Flows, Screens> {
  const { flows, screens: ordinaryScreens } = definition;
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
  const register = (name: string, component: unknown, owner?: FlowDefinition) => {
    if (name in screens) throw new FlowContractError(`Duplicate screen "${name}" in this Feature.`);
    if (
      (typeof component !== "function" && (typeof component !== "object" || component === null)) ||
      isFlow(component)
    ) {
      throw new FlowContractError(`Export a screen component for "${name}".`);
    }
    screens[name] = {
      screen: bindScreen(owner, component as ComponentType<object>, name),
      ...("options" in component && { options: component.options }),
      ...("linking" in component && { linking: component.linking }),
    };
  };

  for (const [key, flow] of Object.entries(flows)) {
    if (key === "screens") {
      throw new FlowContractError("The Flow export 'screens' conflicts with the group's screen configuration.");
    }
    if (!isFlow(flow)) {
      throw new FlowContractError(`Expected a Flow for "${key}". Pass ordinary screens separately.`);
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
 * ### bindScreen
 *
 * Keeps the execution out of serializable route params and checks its Flow through useOwner.
 *
 * @param owner - The Flow declaring the screen.
 * @param component - The screen to render with the active execution.
 * @param name - The route name for React DevTools.
 * @returns A stable component for the static navigator.
 */
function bindScreen(owner: FlowDefinition | undefined, component: ComponentType<object>, name: string) {
  /**
   * ### RegisteredScreen
   *
   * Shares the same navigation object with native hooks and the component.
   *
   * @param props - The original route props.
   * @returns The registered screen, subscribed to its owner when declared by a Flow.
   * @throws FlowContractError when a Flow screen has no initialized owner.
   */
  // biome-ignore lint/correctness/noComponentHookFactories: static registration runs once outside React render.
  const RegisteredScreen = (props: object) => {
    const navigation = useScreenNavigation();
    const execution = useOwner(owner);
    const screenProps = { ...props, navigation };
    const store = owner ? contexts.get(execution) : undefined;
    if (owner && store === undefined) throw new FlowContractError("The screen has no active Flow context.");
    if (store === null) return null;
    const screen = store
      ? createElement(ConnectedFlowScreen, { component, store, screenProps })
      : createElement(component, screenProps);
    return createElement(NavigationContext.Provider, { value: navigation }, screen);
  };
  RegisteredScreen.displayName = `FlowScreen(${name})`;
  return RegisteredScreen;
}
