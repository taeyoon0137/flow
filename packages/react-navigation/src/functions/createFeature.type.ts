/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Route } from "@react-navigation/native";
import type { FlowDefinition } from "@taeyoon0137/flow-core";
import type { JSXElementConstructor } from "react";
import type { Entries, RouteParams, Routes, ScreenFlow, ScreensOf } from "@/types";

/**
 * ### RegisteredFeature
 *
 * All public Flows and the React Navigation group built from their screens ([FEAT-1]).
 *
 * @typeParam Flows - The public Flows.
 * @typeParam Screens - Ordinary screens, such as the initial route.
 */
export type RegisteredFeature<Flows, Screens> = Readonly<Flows> & {
  /**
   * ### screens
   *
   * The route names and props of both ordinary and Flow-owned screens.
   */
  readonly screens: Flows extends CheckedFlows<Flows>
    ? {
        readonly [Item in FeatureRoutes<Flows, Screens> as Item["name"]]: ScreenConfig<Item["name"], Item["value"]>;
      }
    : unknown;
};

/**
 * ### CheckedFlows
 *
 * Checks each owner against its registered name and its actual screen exports.
 * The group reserves the property `screens`.
 *
 * @typeParam Flows - The Feature's exported Flows.
 */
type CheckedFlows<Flows> = {
  [Name in keyof Flows]: Name extends "screens"
    ? never
    : Flows[Name] extends { readonly screens: infer Screens }
      ? FlowDefinition & { readonly screens: CheckedScreens<Screens, Flows[Name]> }
      : FlowDefinition;
};

/**
 * ### CheckedScreens
 *
 * Checks ordinary and Flow-owned screens against their route declarations. Screens with no route props need no parameters.
 *
 * @typeParam Screens - The screen barrel passed to the Feature or exported by a Flow.
 * @typeParam Owner - The context of the declaring Flow, omitted for ordinary screens.
 */
export type CheckedScreens<Screens, Owner = void> = {
  [Name in keyof Screens]: [RouteParams<Name, Screens[Name]>] extends [never]
    ? never
    : JSXElementConstructor<
        { route: Route<Name & string, RouteParams<Name, Screens[Name]>> } & (Owner extends FlowDefinition
          ? { flow: ScreenFlow<Owner> }
          : unknown)
      >;
};

/**
 * ### FeatureRoutes
 *
 * Collects the actual components to register in a Feature's group.
 *
 * @typeParam Flows - The exported Flows.
 * @typeParam Screens - Ordinary screens outside the Flows.
 */
type FeatureRoutes<Flows, Screens> = Routes<{ [Owner in keyof Flows]: ScreensOf<Flows[Owner]> }> | Entries<Screens>;

/**
 * ### ScreenConfig
 *
 * React Navigation supplies route props. The library supplies the owner for Flow screens.
 *
 * @typeParam Name - The route name in the screen barrel.
 * @typeParam Screen - The component with its optional presentation and link settings.
 */
type ScreenConfig<Name, Screen> = {
  /**
   * ### screen
   *
   * Static configuration infers params from the route. Dynamic navigators can
   * omit the params property when the route accepts undefined.
   */
  readonly screen: JSXElementConstructor<{ route: Pick<Route<Name & string, RouteParams<Name, Screen>>, "params"> }>;
} & Pick<Screen, Extract<"options" | "linking", keyof Screen>>;
