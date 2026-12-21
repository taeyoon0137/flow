/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { defineConfig } from "tsup";

const config = defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  // Keep a single registry of definitions and failure classes in the application bundle.
  noExternal: ["@taeyoon0137/flow-core"],
  dts: { resolve: ["@taeyoon0137/flow-core"] },
  clean: true,
});

export default config;
