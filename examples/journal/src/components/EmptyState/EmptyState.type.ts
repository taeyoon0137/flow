/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { ReactNode } from "react";

/**
 * ### EmptyStateProps
 *
 * Content displayed when a screen has no data or needs a recovery action.
 */
export interface EmptyStateProps {
  /**
   * ### title
   *
   * The heading announced before the explanation.
   */
  readonly title: string;

  /**
   * ### message
   *
   * Explains why content is unavailable and how to proceed.
   */
  readonly message: string;

  /**
   * ### children
   *
   * Optional controls for recovery or creating the first entry.
   */
  readonly children?: ReactNode;
}
