/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Pressable, StyleSheet, Text } from "react-native";

import { useTheme } from "@react-navigation/native";

import { useDraft } from "@/features/JournalFeature/hooks";
import { formatEntryMetadata } from "@/features/JournalFeature/utils";

import type { EntryRowProps } from "./EntryRow.type";

/**
 * ### EntryRow
 *
 * Opens the selected entry by ID and indicates whether it has a pending revision.
 *
 * @param props - A single entry with its plain open callback.
 * @param props.entry - The saved version to preview.
 * @param props.onRead - Receives the selected entry ID.
 * @returns A preview preserving the user's own text.
 */
const EntryRow = ({ entry, onRead }: EntryRowProps) => {
  const { colors } = useTheme();
  const draft = useDraft(entry.id);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onRead(entry.id)}
      style={({ pressed }) => [
        styles.row,
        { borderColor: colors.border, backgroundColor: pressed ? colors.background : colors.card },
      ]}
    >
      <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>
        {entry.title}
      </Text>
      <Text numberOfLines={2} style={[styles.preview, { color: colors.text }]}>
        {entry.body.replace(/\s+/g, " ")}
      </Text>
      <Text style={[styles.date, { color: colors.text }]}>{formatEntryMetadata(entry, Boolean(draft))}</Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: { marginHorizontal: 20, paddingVertical: 18, gap: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  title: { fontWeight: "600", fontSize: 18, lineHeight: 24 },
  preview: { fontSize: 16, lineHeight: 23, opacity: 0.78 },
  date: { fontSize: 14, lineHeight: 20, opacity: 0.6 },
});

export default EntryRow;
