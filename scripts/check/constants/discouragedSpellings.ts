/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Language } from "../types/index.ts";
import type { DiscouragedSpelling } from "./discouragedSpellings.type.ts";

/**
 * ### DISCOURAGED_SPELLINGS
 *
 * Transliterations to avoid, per language, and the term to write instead. A spelling is reported
 * only as a whole word: it may be followed by a Korean particle, but not by other Hangul, so
 * "플로" does not match inside "플로어".
 */
export const DISCOURAGED_SPELLINGS: Readonly<Record<Language, readonly DiscouragedSpelling[]>> = {
  ko: [
    { spelling: "피처", use: "Feature" },
    { spelling: "피쳐", use: "Feature" },
    { spelling: "플로우", use: "Flow" },
    { spelling: "플로", use: "Flow" },
    { spelling: "액션", use: "Action" },
    { spelling: "시나리오", use: "Scenario" },
  ],
  en: [],
};
