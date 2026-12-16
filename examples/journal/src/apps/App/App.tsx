/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createFlowNavigation } from "@taeyoon0137/flow-react-navigation";

import { AppStack } from "../AppStack";

import { ApplicationFlow } from "@/features/ApplicationFeature";

const Navigation = createFlowNavigation(AppStack);

/**
 * ### App
 *
 * Connects the application entry point and native links to the root navigator.
 *
 * @returns The navigator for one application session.
 */
const App = () => (
  <Navigation
    application={ApplicationFlow}
    onLink={ApplicationFlow.handleLink}
    onError={(error, { flow }) => console.error(flow, error)}
  />
);

export default App;
