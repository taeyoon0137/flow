/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createFlow } from "@taeyoon0137/flow-core";

import { NavigationHost } from "@/classes";

/**
 * ### ForeignFlow
 *
 * The Flow of the routes no Flow opened: the initial route the container renders, routes
 * `linking` opens from a URL, restored routes, and the screens of an application not yet moved to
 * Flows. Every route in the navigation state belongs to one Flow Execution ([ACT-1]); a route that
 * takes no Flow from the Flow that opened it, the route before it, or the route that holds its
 * navigator belongs to the live execution of this Flow. When none is live, the ApplicationFlow
 * Execution starts one ([FLOW-18]) and ignores its Cancellation, which comes when its last route
 * is gone ([FLOW-14]). Any other failure it emits goes up to the ApplicationFlow, which ends the application
 * unless it handles it ([COMP-14], [COMP-15], [FLOW-19]).
 *
 * A screen of this Flow prepares Flows with `useFlow(Target)` and starts them through the
 * result. A Flow that starts it gains nothing: that execution takes no route, so it is cancelled
 * at once. Its entry point waits for the first route. After that the attached routes keep the
 * execution live ([ACT-6]); an ordinary start of it returns at once.
 *
 * @example
 * const LegacyCartScreen = () => {
 *   const paymentFlow = useFlow(PaymentFeature.PaymentFlow);
 *   return (
 *     <Button
 *       title="Pay"
 *       onPress={() =>
 *         paymentFlow.start({ orderId: "123" }, {
 *           onFailed: { Cancelled: Failure.Cancelled.ignore },
 *         })
 *       }
 *     />
 *   );
 * };
 */
const ForeignFlow = createFlow(
  /**
   * ### entry
   *
   * @param execution - The owner of routes opened outside a Flow.
   * @returns A promise for the first route or termination when started by the host, otherwise undefined.
   */
  (execution) => NavigationHost.of(execution).waitForRoute(execution),
  { name: "ForeignFlow" },
);

export default ForeignFlow;
