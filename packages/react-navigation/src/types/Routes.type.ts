/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * ### Routes
 *
 * Collects the same route names for React Navigation's groups and the global param list.
 *
 * @typeParam Groups - Each Flow's components or their parameter types.
 */
export type Routes<Groups> = { [Owner in keyof Groups]: Entries<Groups[Owner]> }[keyof Groups];

/**
 * ### Entries
 *
 * Keeps a route name paired with its own component or parameters across barrel unions.
 *
 * @typeParam Table - A screen barrel or its parameter map.
 */
export type Entries<Table> = {
  [Name in keyof Table]: { name: Name; value: Table[Name] };
}[keyof Table];
