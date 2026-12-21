/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useMemo, useState } from "react";
import { Alert, ScrollView, Share, StyleSheet, Text, View } from "react-native";

import { useNavigation, useTheme } from "@react-navigation/native";
import { Failure, useFlow } from "@taeyoon0137/flow-react-navigation";

import { EmptyState } from "@/components";

import { showMenu } from "./utils";

import { HeaderButton } from "@/features/JournalFeature/components";
import { EditFlow } from "@/features/JournalFeature/flows/EditFlow";
import { useDraft, useEntries, useScreenOptions } from "@/features/JournalFeature/hooks";
import { removeEntry, toggleBookmark } from "@/features/JournalFeature/stores";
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
const EntryScreen = ({ route, flow: readFlow }: EntryScreenProps) => {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const editFlow = useFlow(EditFlow, { onFailed: { Cancelled: Failure.Cancelled.ignore } });
  const [deleting, setDeleting] = useState(false);
  const entry = useEntries().find((item) => item.id === route.params.id);
  const draft = useDraft(route.params.id);
  const options = useMemo(() => {
    if (!entry || deleting) return { headerRight: undefined };
    /**
     * ### manage
     *
     * Offers bookmark, share and delete actions for the current entry.
     */
    const manage = () => {
      const actions = [
        {
          text: entry.bookmarked ? "책갈피에서 제거" : "책갈피에 추가",
          /**
           * ### onPress
           *
           * @returns A promise that settles after the bookmark change.
           */
          onPress: async () => {
            if (!(await toggleBookmark(entry.id)) && navigation.isFocused()) {
              Alert.alert("책갈피를 변경할 수 없어요");
            }
          },
        },
        {
          text: "공유",
          onPress: () =>
            Share.share({ message: [entry.title, entry.body].join("\n\n") }).catch(() => {
              if (navigation.isFocused()) Alert.alert("공유를 시작하지 못했어요");
            }),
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
                /**
                 * ### onPress
                 *
                 * @returns A promise that settles after deletion and release of the reader on success.
                 */
                onPress: async () => {
                  if (!navigation.isFocused()) return;
                  setDeleting(true);
                  if (await removeEntry(entry.id)) {
                    readFlow.complete.release();
                    return;
                  }
                  setDeleting(false);
                  if (navigation.isFocused()) Alert.alert("기록을 삭제하지 못했어요");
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
          <HeaderButton title={draft ? "이어서 수정" : "수정"} onPress={() => editFlow.start(entry)} />
          <HeaderButton title="더 보기" onPress={manage} />
        </View>
      ),
    };
  }, [readFlow, editFlow, entry, draft, navigation, deleting]);
  useScreenOptions(options);
  if (deleting) return <EmptyState title="삭제 중" message="기록과 임시 저장한 내용을 함께 지우고 있어요." />;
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
