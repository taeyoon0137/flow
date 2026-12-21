/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * ### DraftWriteResult
 *
 * A successful write, a competing revision, or a storage error the user can retry.
 */
export type DraftWriteResult = true | "conflict" | "retry";
