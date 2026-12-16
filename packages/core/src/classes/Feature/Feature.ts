/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { FlowContractError } from "../Errors";

/**
 * ### Feature
 *
 * A set of Flows that belong to one area of the application ([FEAT-1]). Declare one class per
 * Feature and expose each Flow as a static member. Document when to invoke each Flow
 * on its class so callers see the same guidance across Features.
 *
 * A Feature is never instantiated and never runs ([FEAT-1]), and it holds Flows, not other Features ([FEAT-3]). The
 * runtime never reads it, so moving a Flow to another Feature changes no behavior ([FEAT-4]).
 *
 * @example
 * class AuthenticateFeature extends Feature {
 *   static readonly BiometricAuthenticateFlow = BiometricAuthenticateFlow;
 *   static readonly FingerprintScanFlow = FingerprintScanFlow;
 *   static readonly PasswordAuthenticateFlow = PasswordAuthenticateFlow;
 * }
 *
 * this.invoke(AuthenticateFeature.BiometricAuthenticateFlow, { input: { reason: "Approve payment" } });
 *
 * export default AuthenticateFeature;
 */
abstract class Feature {
  /**
   * ### constructor
   *
   * A Feature has no instances ([FEAT-1]).
   *
   * @throws FlowContractError always.
   */
  protected constructor() {
    throw new FlowContractError(
      `${new.target.name} was created with new; a Feature is a set of Flows, never instantiated.`,
    );
  }
}

export default Feature;
