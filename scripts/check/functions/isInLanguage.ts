/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Language } from "../types/index.ts";

/**
 * ### isInLanguage
 *
 * Whether the file at `path` belongs to the specification text of `language` (`docs/<language>/`).
 *
 * @param path - The file, relative to the repository root, with `/`.
 * @param language - The language to test for.
 * @returns `true` when the file is under `docs/<language>/`.
 */
export function isInLanguage(path: string, language: Language): boolean {
  return path.startsWith(`docs/${language}/`);
}
