/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { openEntry } from "./openEntry";

import type { ApplicationContext } from "@/features/ApplicationFeature";

/**
 * ### handleLink
 *
 * Routes the previous screen URL and the current entry URL to the same purpose ([COMP-16]).
 *
 * @param url - A native URL, before any screen matching.
 * @param application - The current root, which owns the startup policy.
 * @returns True for all journal URLs, including malformed paths that should open nothing.
 */
export function handleLink(url: string, application: ApplicationContext): boolean {
  if (!url.startsWith("flowjournal://")) return false;
  const id = /^flowjournal:\/\/(?:entry|read)\/([a-z0-9-]+)\/?(?:[?#].*)?$/.exec(url)?.[1];
  if (id) openEntry(application, id);
  return true;
}
