/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createElement, useSyncExternalStore } from "react";

import type { ConnectedFlowScreenProps } from "./ConnectedFlowScreen.type";

/**
 * ### ConnectedFlowScreen
 *
 * State changes can arrive while a route is leaving. Retain the verified owner until
 * the navigator renders a different route instead of resolving ownership on each write.
 *
 * @param props - The screen and its verified execution store.
 * @returns The screen with its current snapshot, or null if its execution ended during removal.
 */
const ConnectedFlowScreen = ({ component, store, screenProps }: ConnectedFlowScreenProps) => {
  const flow = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!flow) return null;
  const props = { ...screenProps, flow };
  return createElement(component, props);
};

export default ConnectedFlowScreen;
