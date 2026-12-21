/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Cancelled } from "../Cancelled";
import type { Crashed } from "../Crashed";
import type { FailureArgs, FailureClass, FailureHandler, FailureInterface, FailureOf } from "./Failure.type";

/**
 * ### Failure
 *
 * A failure: the Flow did not achieve its purpose ([FLOW-6]). Each kind of failure is a class that
 * extends `Failure`, and its type argument is the format of the value it carries ([FLOW-7]).
 * Handlers are registered for a class and match every instance of it, subclasses included, so an
 * intermediate class groups failures into a range ([COMP-3]). Registering `Failure` itself
 * matches every failure.
 *
 * A concrete failure class declares its `code`, a string that names the kind in logs and error
 * messages. It is declared, not derived from the class name, because minifiers rename classes.
 * The literal type of `code` also keeps two failure classes with the same value format apart at
 * the type level.
 *
 * @typeParam Value - The format of the value the failure carries. `undefined`, the default, means
 *   it carries none.
 * @example
 * export class LockedOut extends Failure<{ retryAfterSeconds: number }> {
 *   readonly code = "LockedOut";
 * }
 * export class Unavailable extends Failure {
 *   readonly code = "Unavailable";
 * }
 *
 * this.fail(new LockedOut({ retryAfterSeconds: 30 }));
 * onFailed: [LockedOut.handle((failure) => showTimeout(failure.value.retryAfterSeconds))],
 */
abstract class Failure<Value = undefined> implements FailureInterface<Value> {
  /**
   * ### Cancelled
   *
   * Cancellation, the failure every Flow may emit without listing it in its contract ([FLOW-8]).
   */
  declare static readonly Cancelled: typeof Cancelled;

  /**
   * ### Crashed
   *
   * A Crash, the failure of a Flow Execution stopped by an unexpected error ([FLOW-20]).
   */
  declare static readonly Crashed: typeof Crashed;

  /**
   * ### define
   *
   * Creates a failure kind with a stable diagnostic code ([FLOW-7]).
   *
   * @typeParam Code - Literal identifying the failure.
   * @param code - The name retained in production builds.
   * @returns A failure constructor that supports the usual typed handlers.
   * @example
   * const LockedOut = Failure.define("LockedOut")<{ retryAfterSeconds: number }>;
   */
  static define<const Code extends string>(code: Code) {
    return class DefinedFailure<Payload = undefined> extends Failure<Payload> {
      /**
       * ### code
       *
       * The code shared by instances of this failure kind.
       */
      readonly code = code;
    };
  }

  /**
   * ### handle
   *
   * Pairs this failure class with a handler for it and its subclasses ([COMP-3]).
   *
   * @typeParam Kind - Inferred from the class before `.handle`.
   * @param this - The failure class to match.
   * @param handle - Receives the typed failure. A returned promise keeps the caller live.
   * @returns An ordered entry for the invocation's onFailed list.
   */
  static handle<Kind extends FailureClass>(this: Kind, handle: (failure: FailureOf<Kind>) => void): FailureHandler {
    // Flow checks instanceof before calling the handler ([COMP-3]).
    // biome-ignore lint/complexity/noThisInStatic: the concrete subclass determines which failures match.
    return { type: this, handle: handle as FailureHandler["handle"] };
  }

  /**
   * ### code
   *
   * Names the kind of failure in logs and error messages.
   */
  abstract readonly code: string;

  /**
   * ### value
   *
   * The value the failure carries, in the format its class declares.
   */
  readonly value: Value;

  /**
   * ### constructor
   *
   * Stores the value the caller will receive if this failure matches a handler ([COMP-3]).
   *
   * @param value - The value the failure carries, in the format `Value` declares. It may be omitted
   *   only when that format admits `undefined`, and then the failure carries `undefined`.
   */
  constructor(...[value]: FailureArgs<Value>) {
    // `FailureArgs` makes the argument optional only when `Value` admits `undefined`.
    this.value = value as Value;
  }
}

export default Failure;
