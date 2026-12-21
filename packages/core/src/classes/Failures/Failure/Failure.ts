/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Cancelled } from "../Cancelled";
import type { Crashed } from "../Crashed";
import type {
  FailureArgs,
  FailureClass,
  FailureHandler,
  FailureInterface,
  FailureOf,
  FailureRegistration,
} from "./Failure.type";

/**
 * ### registrationId
 *
 * Two classes may share a diagnostic code. Each registration needs its own position ([COMP-3]).
 */
let registrationId = 0;

/**
 * ### registrations
 *
 * Recognize entries created by handle without reserving names in user contracts.
 */
const registrations = new WeakSet<object>();

/**
 * ### isFailureHandler
 *
 * @param entry - A value from the invocation's handler object.
 * @returns Whether a failure class registered this entry.
 */
export function isFailureHandler(entry: unknown): entry is FailureHandler {
  return typeof entry === "object" && entry !== null && registrations.has(entry);
}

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
 * const LockedOut = Failure.define("LockedOut")<{ retryAfterSeconds: number }>;
 * const Unavailable = Failure.define("Unavailable");
 *
 * fail(new LockedOut({ retryAfterSeconds: 30 }));
 * onFailed: { LockedOut: ({retryAfterSeconds}) => showTimeout(retryAfterSeconds) },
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
   * Matches a propagated failure by class, including subclasses ([COMP-3], [COMP-14]).
   *
   * @typeParam Kind - Class whose payload the callback receives.
   * @param this - The failure class to match.
   * @param receive - Handles the payload. A returned promise keeps the caller live.
   * @returns An entry to spread into onFailed in matching order.
   * @example
   * onFailed: { ...LockedOut.handle(showTimeout), Cancelled: Failure.Cancelled.ignore }
   */
  static handle<Kind extends FailureClass>(
    this: Kind,
    receive: (value: FailureOf<Kind>["value"]) => void,
  ): FailureRegistration {
    const handler: FailureHandler = {
      // biome-ignore lint/complexity/noThisInStatic: match the subclass, never its diagnostic code.
      type: this,
      handle: (failure) => receive((failure as FailureOf<Kind>).value),
    };
    registrations.add(Object.freeze(handler));
    return { [`@failure/${++registrationId}`]: handler };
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
