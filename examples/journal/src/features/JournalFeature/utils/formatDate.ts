/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * ### date
 *
 * Shared calendar formatter for entry titles and metadata.
 */
const date = new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric" });

/**
 * ### formatDate
 *
 * Formats dates in the device time zone.
 *
 * @param time - Epoch milliseconds.
 * @returns A Korean calendar date.
 */
export function formatDate(time: number) {
  return date.format(time);
}
