/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Flow } from "../Flow";
import { NavigationHost } from "../NavigationHost";

/**
 * ### ForeignFlow
 *
 * The Flow of the routes no Flow opened: the initial route the container renders, routes
 * `linking` opens from a URL, restored routes, and the screens of an application not yet moved to
 * Flows. Every route in the navigation state belongs to one Flow Execution ([ACT-1]); a route that
 * takes no Flow from the Flow that opened it, the route before it, or the route that holds its
 * navigator belongs to the live execution of this Flow. When none is live, the ApplicationFlow
 * Execution invokes one ([FLOW-18]) and ignores its Cancellation, which comes when its last route
 * is gone ([FLOW-14]). Any other failure it emits goes up to the ApplicationFlow, which ends the application
 * unless it handles it ([COMP-14], [COMP-15], [FLOW-19]).
 *
 * A screen of this Flow reads it with `useFlow(ForeignFlow)` and invokes Flows through it. A Flow
 * that invokes it gains nothing: that execution takes no route, so it is cancelled at once.
 *
 * @example
 * const LegacyCartScreen = () => {
 *   const foreignFlow = useFlow(ForeignFlow);
 *   const pay = () =>
 *     foreignFlow.invoke(PaymentFeature.PaymentFlow, {
 *       input: { orderId: "123" },
 *       onFailed: [Failure.Cancelled.handle(() => {})],
 *     });
 *   return <Button title="Pay" onPress={pay} />;
 * };
 */
class ForeignFlow extends Flow {
  /**
   * ### name
   *
   * A stable diagnostic name for routes opened outside a Flow.
   */
  readonly name = "ForeignFlow";

  /**
   * ### run
   *
   * Waits for the first route. After that the attached routes keep the execution live ([ACT-6]).
   *
   * @returns A promise until the first attachment, or nothing when invoked by application code.
   */
  protected run(): Promise<void> | undefined {
    return NavigationHost.of(this).waitForRoute(this);
  }
}

export default ForeignFlow;
