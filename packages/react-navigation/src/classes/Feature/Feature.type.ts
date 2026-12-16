/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Route } from "@react-navigation/native";
import type { FlowClass } from "@taeyoon0137/flow-core";
import type { JSXElementConstructor } from "react";
import type { Entries, ExecutionOf, RouteParams, Routes, ScreenParams, ScreensOf } from "@/types";

/**
 * ### RegisteredFeature
 *
 * All public Flows and the React Navigation group built from their screens ([FEAT-1]).
 *
 * @typeParam Flows - The public Flow classes.
 * @typeParam Screens - Ordinary screens, such as the initial route.
 */
export type RegisteredFeature<Flows, Screens> = Readonly<Flows> & {
  /**
   * ### screens
   *
   * The route names and props of both ordinary and Flow-owned screens.
   */
  readonly screens: {
    readonly [Item in FeatureRoutes<Flows, Screens> as Item["name"] & keyof ScreenParams]: ScreenConfig<
      Item["name"],
      Item["value"]
    >;
  };
};

/**
 * ### CheckedFlows
 *
 * Checks each owner against its registered name and its actual screen exports.
 * The group reserves the property `screens`.
 *
 * @typeParam Flows - The Feature's exported Flow classes.
 */
export type CheckedFlows<Flows extends Record<string, FlowClass>> = {
  [Name in keyof Flows]: Name extends "screens"
    ? never
    : Flows[Name]["prototype"] extends ExecutionOf<Name>
      ? Flows[Name] extends { readonly screens: infer Screens }
        ? FlowClass & { readonly screens: CheckedScreens<Screens, Flows[Name]["prototype"]> }
        : FlowClass
      : never;
};

/**
 * ### CheckedScreens
 *
 * Checks ordinary and Flow-owned screens against their route declarations. An
 * undeclared name is invalid even when the component consumes no props.
 *
 * @typeParam Screens - The screen barrel passed to the Feature or exported by a Flow.
 * @typeParam Owner - The declaring Flow's instance, omitted for ordinary screens.
 */
export type CheckedScreens<Screens, Owner = void> = {
  [Name in keyof Screens]: [RouteParams<Name>] extends [never]
    ? never
    : JSXElementConstructor<
        { route: Route<Name & string, RouteParams<Name>> } & (Owner extends void ? unknown : { flow: Owner })
      >;
};

/**
 * ### FeatureRoutes
 *
 * Collects the actual components to register in a Feature's group.
 *
 * @typeParam Flows - The exported Flow classes.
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
  readonly screen: JSXElementConstructor<{ route: Pick<Route<Name & string, RouteParams<Name>>, "params"> }>;
} & Pick<Screen, Extract<"options" | "linking", keyof Screen>>;
