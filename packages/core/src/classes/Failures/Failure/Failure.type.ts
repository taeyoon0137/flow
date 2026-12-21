/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type Failure from "./Failure";

/**
 * ### FailureInterface
 *
 * What every failure carries.
 *
 * @typeParam Value - The format of the value the failure carries.
 */
export interface FailureInterface<Value> {
  /**
   * ### code
   *
   * Names the kind of failure in logs and error messages.
   */
  readonly code: string;

  /**
   * ### value
   *
   * The value the failure carries, in the format its class declares.
   */
  readonly value: Value;
}

/**
 * ### FailureClass
 *
 * A failure class: `Failure` itself, an intermediate class, or a concrete one. The `prototype`
 * member lets a Flow's `fail` read the instance type of each class its contract lists, even
 * where the Flow's own type is still open (inside the class body).
 */
export type FailureClass = (abstract new (
  ...args: never
) => Failure<unknown>) & {
  /**
   * ### prototype
   *
   * The instance type of the class: the failures it produces.
   */
  readonly prototype: Failure<unknown>;
};

/**
 * ### FailureHandler
 *
 * A class and the handler to run for it or any subclass ([COMP-3]).
 */
export interface FailureHandler {
  /**
   * ### type
   *
   * The failure class that matches this handler, including subclasses ([COMP-3]).
   */
  readonly type: FailureClass;

  /**
   * ### handle
   *
   * Receives a matching failure.
   *
   * @param failure - An instance of the registered class.
   */
  readonly handle: (failure: Failure<unknown>) => void;
}

/**
 * ### FailureRegistration
 *
 * A class-specific entry spread into onFailed. String keys preserve its position
 * among named handlers, whereas symbols would always be enumerated last ([COMP-3]).
 */
export type FailureRegistration = Readonly<Record<`@failure/${number}`, FailureHandler>>;

/**
 * ### FailureOf
 *
 * The failures a failure class produces: its instances.
 *
 * @typeParam Class - The failure class whose instances are meant.
 */
export type FailureOf<Class extends FailureClass> = Class extends abstract new (
  ...args: never
) => infer Instance
  ? Instance
  : never;

/**
 * ### FailureArgs
 *
 * The constructor arguments of a failure: the value is optional when its format admits `undefined`.
 *
 * @typeParam Value - The format of the value the failure carries.
 */
export type FailureArgs<Value> = [undefined] extends [Value] ? [value?: Value] : [value: Value];
