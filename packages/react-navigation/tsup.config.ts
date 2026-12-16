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
  // flow-core is part of this package: applications install and import this package alone, and
  // exactly one copy of the Flow and Failure classes exists, so `instanceof` holds.
  noExternal: ["@taeyoon0137/flow-core"],
  dts: { resolve: ["@taeyoon0137/flow-core"] },
  clean: true,
});

export default config;
