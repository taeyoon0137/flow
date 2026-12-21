/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { JSXElementConstructor } from "react";

/**
 * ### ScreenParams
 *
 * Each screen with route inputs declares them once under its exported name.
 * The screen barrel determines ownership independently of this declaration.
 *
 * @example
 * // Module augmentation
 * declare module "@taeyoon0137/flow-react-navigation" {
 *   interface ScreenParams {
 *     Entry: { id: string };
 *   }
 * }
 */
// biome-ignore lint/suspicious/noEmptyInterface: screen type files supply route parameters.
export interface ScreenParams {}

/**
 * ### FlowRouteParams
 *
 * An exported Flow screen without a declaration takes no parameters.
 *
 * @typeParam Name - The name exported by the screen barrel.
 */
export type FlowRouteParams<Name> = Name extends keyof ScreenParams
  ? ScreenParams[Name] extends object | undefined
    ? ScreenParams[Name]
    : never
  : undefined;

/**
 * ### RouteParams
 *
 * Prefer the declared inputs even when the screen ignores its props.
 * Ordinary screens can supply their own React Navigation route types.
 *
 * @typeParam Name - Registered route name.
 * @typeParam Screen - Component registered in a screen barrel.
 */
export type RouteParams<Name, Screen> = Name extends keyof ScreenParams
  ? FlowRouteParams<Name>
  : Screen extends JSXElementConstructor<infer Props>
    ? Props extends { route: infer Route }
      ? "params" extends keyof Route
        ? Route["params"] extends object | undefined
          ? Route["params"]
          : never
        : undefined
      : undefined
    : never;
