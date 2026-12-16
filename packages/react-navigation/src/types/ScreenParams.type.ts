/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * ### ScreenParams
 *
 * Each screen's type file declares its exported route name here. Use undefined for
 * a route without params. A declaration alone does not register a component.
 *
 * @example
 * // Module augmentation
 * declare module "@taeyoon0137/flow-react-navigation" {
 *   interface ScreenParams {
 *     Compose: undefined;
 *     Entry: EntryScreenParams;
 *   }
 * }
 */
// biome-ignore lint/suspicious/noEmptyInterface: Screen type files contribute their route declarations.
export interface ScreenParams {}

/**
 * ### RouteParams
 *
 * A route needs a declaration even when its params are undefined. Reject the
 * entire declaration if any member is outside React Navigation's parameter type.
 *
 * @typeParam Name - The route name exported by the screen barrel.
 */
export type RouteParams<Name> = Name extends keyof ScreenParams
  ? ScreenParams[Name] extends object | undefined
    ? ScreenParams[Name]
    : never
  : never;
