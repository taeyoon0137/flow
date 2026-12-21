/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useContext, useMemo } from "react";

import { NavigationContext } from "@react-navigation/native";

import { NavigationHostContext } from "@/contexts";

/**
 * ### useScreenNavigation
 *
 * Keeps ordinary beforeRemove listeners intact. A reset that commits a release must not
 * prompt for a decision after the execution has ended ([ACT-10], [COMP-10]).
 *
 * @returns Navigation scoped to the registered screen and its children.
 */
export function useScreenNavigation() {
  const host = useContext(NavigationHostContext);
  const navigation = useContext(NavigationContext);
  return useMemo(() => {
    if (!host || !navigation) return navigation;
    /**
     * ### addListener
     *
     * @param type - The event requested by the navigator or screen.
     * @param listener - The registered listener.
     * @returns React Navigation's original unsubscribe function.
     */
    const addListener: typeof navigation.addListener = (type, listener) => {
      if (type !== "beforeRemove") return navigation.addListener(type, listener);
      return navigation.addListener(type, (event) => {
        if (event.data && "action" in event.data && host.isRemoving(event.data.action)) return;
        listener(event);
      });
    };
    return { ...navigation, addListener };
  }, [navigation, host]);
}
