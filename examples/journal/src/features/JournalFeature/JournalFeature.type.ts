/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type * as flows from "./flows";

/**
 * ### Entry
 *
 * A saved page with a stable identity, creation date and bookmark.
 */
export interface Entry extends Draft {
  /**
   * ### id
   *
   * The stable identifier used by links, edits and bookmarks.
   */
  readonly id: string;

  /**
   * ### savedAt
   *
   * Creation time in milliseconds since the Unix epoch. Editing preserves this value.
   */
  readonly savedAt: number;

  /**
   * ### bookmarked
   *
   * Whether the entry appears in the bookmarks filter.
   */
  readonly bookmarked: boolean;
}

/**
 * ### Draft
 *
 * Editable text shared by a new entry and a revision.
 */
export interface Draft {
  /**
   * ### title
   *
   * The editable title. The editor supplies a date when a blank title is submitted.
   */
  readonly title: string;

  /**
   * ### body
   *
   * The text as entered, including unfinished paragraphs and whitespace.
   */
  readonly body: string;
}

/**
 * ### JournalFlows
 *
 * Derives the journal entry points from the same exports passed to Feature.from.
 */
type JournalFlows = typeof flows;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  /**
   * ### FlowList
   *
   * Registers this Feature's Flow names for screen props.
   */
  interface FlowList extends JournalFlows {}
}
