/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useMemo } from "react";
import { Alert, ScrollView, Share, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@react-navigation/native";

import { EmptyState } from "@/components";

import { showMenu } from "./utils";

import { HeaderButton } from "@/features/JournalFeature/components";
import { useDraft, useEntries, useScreenOptions } from "@/features/JournalFeature/hooks";
import { formatEntryMetadata } from "@/features/JournalFeature/utils";

import type { EntryScreenProps } from "./EntryScreen.type";

/**
 * ### EntryScreen
 *
 * Reads the latest saved version by ID, including changes made while the reader stays mounted.
 *
 * @param props - The reader execution and the route's serializable entry identifier.
 * @returns A reader that stays up to date while the editor is open.
 */
const EntryScreen = ({ flow: readFlow, route }: EntryScreenProps) => {
  const { colors } = useTheme();
  const entry = useEntries().find((item) => item.id === route.params.id);
  const draft = useDraft(route.params.id);
  const options = useMemo(() => {
    if (!entry) return { headerRight: undefined };
    /**
     * ### manage
     *
     * Offers bookmark, share and delete actions for the current entry.
     */
    const manage = () => {
      const actions = [
        {
          text: entry.bookmarked ? "책갈피에서 제거" : "책갈피에 추가",
          onPress: async () => {
            if ((await readFlow.toggleBookmark(entry.id)) === "retry") Alert.alert("책갈피를 변경할 수 없어요");
          },
        },
        {
          text: "공유",
          onPress: () =>
            Share.share({ message: [entry.title, entry.body].join("\n\n") }).catch(() =>
              Alert.alert("공유를 시작하지 못했어요"),
            ),
        },
        {
          text: "삭제",
          style: "destructive" as const,
          onPress: () =>
            Alert.alert("기록을 삭제할까요?", "이 기기에서 글과 수정 중인 내용이 삭제돼요. 되돌릴 수 없어요.", [
              { text: "취소", style: "cancel" },
              {
                text: "삭제",
                style: "destructive",
                onPress: async () => {
                  if ((await readFlow.remove(entry.id)) === "retry") Alert.alert("기록을 삭제하지 못했어요");
                },
              },
            ]),
        },
      ];
      showMenu(entry.title, actions);
    };
    return {
      headerRight: () => (
        <View style={styles.controls}>
          <HeaderButton title={draft ? "이어서 수정" : "수정"} onPress={() => readFlow.edit(entry)} />
          <HeaderButton title="더 보기" onPress={manage} />
        </View>
      ),
    };
  }, [readFlow, entry, draft]);
  useScreenOptions(options);
  if (!entry) return <EmptyState title="기록을 찾을 수 없어요" message="이 기기에 저장된 기록만 열 수 있어요." />;
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.card }}
      contentContainerStyle={styles.article}
    >
      <Text style={[styles.date, { color: colors.text }]}>{formatEntryMetadata(entry, Boolean(draft))}</Text>
      <Text selectable accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
        {entry.title}
      </Text>
      <Text selectable style={[styles.body, { color: colors.text }]}>
        {entry.body}
      </Text>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  controls: { flexDirection: "row", alignItems: "center", gap: 8 },
  article: {
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 80,
  },
  date: { fontSize: 14, lineHeight: 20, opacity: 0.6 },
  title: { fontSize: 27, lineHeight: 36, fontWeight: "700", marginTop: 10, marginBottom: 24 },
  body: { fontSize: 18, lineHeight: 31 },
});

EntryScreen.options = { title: "" } as const;

export default EntryScreen;
