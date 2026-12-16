/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { LinkingOptions, ParamListBase } from "@react-navigation/native";

/**
 * ### FlowLinkingOptions
 *
 * The URL source options shared by static and dynamic navigation containers.
 */
export type FlowLinkingOptions = Pick<LinkingOptions<ParamListBase>, "getInitialURL" | "subscribe" | "filter"> & {
  /**
   * ### enabled
   *
   * Disabling native linking also disables delivery to the application.
   */
  readonly enabled?: boolean | "auto";
};
