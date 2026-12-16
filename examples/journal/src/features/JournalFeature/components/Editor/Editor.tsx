/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useMemo, useRef } from "react";
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { useTheme } from "@react-navigation/native";

import { useJournalDraft } from "./hooks";

import { HeaderButton } from "../HeaderButton";

import { useScreenOptions } from "@/features/JournalFeature/hooks";

import type { ComponentRef } from "react";
import type { EditorProps } from "./Editor.type";

/**
 * ### Editor
 *
 * Edits a new or existing page using the same keyboard and dismissal behavior.
 *
 * @param props - The initial entry and its save callback.
 * @returns A keyboard-aware text editor with a native dismissal guard.
 */
const Editor = (props: EditorProps) => {
  const { colors, dark } = useTheme();
  const placeholderTextColor = dark ? "#aaa" : "#707070";
  const { draft, setDraft, ready, submitting, leaving, submit, status, writeFailed, close } = useJournalDraft(props);
  const bodyField = useRef<ComponentRef<typeof TextInput>>(null);
  const options = useMemo(
    () => ({
      headerLeft:
        Platform.OS === "ios"
          ? () => <HeaderButton title="닫기" onPress={close} disabled={submitting || leaving} />
          : undefined,
      headerRight: () => <HeaderButton title={submitting ? "저장 중" : "저장"} disabled={!ready} onPress={submit} />,
    }),
    [close, ready, submitting, leaving, submit],
  );
  useScreenOptions(options);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: colors.card }}
      contentContainerStyle={styles.editor}
    >
      <TextInput
        style={[styles.title, { color: colors.text }]}
        placeholder="제목 (선택)"
        placeholderTextColor={placeholderTextColor}
        accessibilityLabel="제목"
        value={draft.title}
        onChangeText={(title) => setDraft((current) => ({ ...current, title }))}
        editable={!submitting && !leaving}
        maxLength={100}
        returnKeyType="next"
        onSubmitEditing={() => bodyField.current?.focus()}
      />
      <View style={[styles.status, { borderColor: colors.border }]}>
        <Text style={[styles.hint, { color: writeFailed ? colors.notification : colors.text }]}>
          {status || "제목을 비우면 날짜로 저장돼요"}
        </Text>
        <Text style={[styles.hint, { color: colors.text }]}>{draft.body.length.toLocaleString("ko-KR")}자</Text>
      </View>
      <TextInput
        ref={bodyField}
        style={[styles.body, { color: colors.text }]}
        multiline
        scrollEnabled={false}
        placeholder="내용을 입력하세요"
        placeholderTextColor={placeholderTextColor}
        accessibilityLabel="내용"
        value={draft.body}
        onChangeText={(body) => setDraft((current) => ({ ...current, body }))}
        editable={!submitting && !leaving}
        textAlignVertical="top"
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  editor: {
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 40,
  },
  title: { fontSize: 24, lineHeight: 34, fontWeight: "600", paddingVertical: 12 },
  status: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 4,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  hint: { fontSize: 13, opacity: 0.65 },
  body: { fontSize: 18, lineHeight: 30, paddingTop: 16, minHeight: 180, flexGrow: 1 },
});

export default Editor;
