/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type {
  GenericNavigation,
  NavigationProp,
  NavigatorTypeBagBase,
  RootNavigator,
  StackActionHelpers,
  StackNavigationState,
  TypedNavigator,
} from "@react-navigation/native";
import type { Routes } from "./Routes.type";
import type { ScreenList } from "./ScreenList.type";

/**
 * ### RootStackParamList
 *
 * Projects the merged root interface into a parameter map for native stack generics.
 * This also includes routes an existing app registers directly with React Navigation.
 */
export type RootStackParamList = {
  [Name in keyof ReactNavigation.RootParamList]: ReactNavigation.RootParamList[Name];
};

/**
 * ### RegisteredRoutes
 *
 * Flattens the per-Flow parameter maps independently of the application's navigator.
 */
type RegisteredRoutes = {
  [Item in Routes<ScreenList> as Item["name"]]: Item["value"];
};

/**
 * ### RootNavigation
 *
 * Static navigators can carry a broad parameter list before their groups are resolved.
 * Use the merged route map for actions and keep the registered stack's options and events.
 *
 * @typeParam Bag - The registered navigator's type information.
 */
type RootNavigation<Bag extends NavigatorTypeBagBase> = Bag["State"]["type"] extends "stack"
  ? NavigationProp<
      RootStackParamList,
      keyof RootStackParamList,
      Bag["NavigatorID"],
      StackNavigationState<RootStackParamList>,
      Bag["ScreenOptions"],
      Bag["EventMap"]
    > &
      StackActionHelpers<RootStackParamList>
  : GenericNavigation<RootStackParamList>;

declare global {
  namespace ReactNavigation {
    /**
     * ### RootParamList
     *
     * Merges Flow routes with the ordinary routes inferred from RootNavigator.
     */
    interface RootParamList extends RegisteredRoutes {}
  }
}

// Module augmentation
declare module "@react-navigation/native" {
  /**
   * ### useNavigation
   *
   * Infers stack actions for screens under the registered root stack. React Navigation's
   * explicit generic overload remains available for other navigation contexts.
   *
   * @returns The screen navigation object with the registered root routes.
   */
  function useNavigation(): RootNavigator extends TypedNavigator<infer Bag, infer _Config>
    ? RootNavigation<Bag>
    : GenericNavigation<RootStackParamList>;
}
