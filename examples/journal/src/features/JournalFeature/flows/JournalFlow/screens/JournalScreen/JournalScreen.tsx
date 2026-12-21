/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useCallback, useMemo, useRef, useState } from "react";
import { Button, FlatList, Keyboard, StyleSheet, View } from "react-native";

import NativeSegmentedControl from "@react-native-segmented-control/segmented-control";
import { useTheme } from "@react-navigation/native";
import { Failure, useFlow } from "@taeyoon0137/flow-react-navigation";

import { EmptyState } from "@/components";

import { EntryRow } from "./components";

import { HeaderButton } from "@/features/JournalFeature/components";
import { ComposeFlow } from "@/features/JournalFeature/flows/ComposeFlow";
import { ReadFlow } from "@/features/JournalFeature/flows/ReadFlow";
import { useDraft, useEntries, useScreenOptions } from "@/features/JournalFeature/hooks";

import type { SegmentedControlProps } from "@react-native-segmented-control/segmented-control";
import type { NativeStackNavigationOptions } from "@react-navigation/native-stack";
import type { ComponentType } from "react";
import type { SearchBarCommands } from "react-native-screens";
import type { Entry } from "@/features/JournalFeature";
import type { JournalScreenProps } from "./JournalScreen.type";

// Version 2.5.7 still extends the removed NativeMethods type. This screen needs only its public props.
const SegmentedControl = NativeSegmentedControl as unknown as ComponentType<SegmentedControlProps>;

/**
 * ### JournalScreen
 *
 * Searches saved text and lets readers limit the results to bookmarks.
 *
 * @param _props - The route registered for the journal list.
 * @returns Search and bookmark filters over the same persisted collection.
 */
const JournalScreen = (_props: JournalScreenProps) => {
  const readFlow = useFlow(ReadFlow, { onFailed: { Cancelled: Failure.Cancelled.ignore } });
  const entries = useEntries();
  const hasDraft = Boolean(useDraft());
  const [query, setQuery] = useState("");
  const [bookmarked, setBookmarked] = useState(false);
  const list = useRef<FlatList<Entry>>(null);
  const search = useRef<SearchBarCommands>(null);
  const { colors, dark } = useTheme();
  /**
   * ### top
   *
   * Returns the list to its first result after a filter or content change.
   */
  const top = useCallback(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);
  const composeFlow = useFlow(ComposeFlow, {
    /**
     * ### onCompleted
     *
     * Clears the filters so the saved entry is visible when the reader closes.
     */
    onCompleted: () => {
      search.current?.cancelSearch();
      setBookmarked(false);
      setQuery("");
      top();
    },
    onFailed: { Cancelled: Failure.Cancelled.ignore },
  });
  /**
   * ### compose
   *
   * Opens the editor and resets filters only after the new entry is saved.
   */
  const compose = useCallback(() => {
    Keyboard.dismiss();
    composeFlow.start();
  }, [composeFlow]);
  /**
   * ### read
   *
   * Starts a reader for a list selection.
   *
   * @param id - ID of the saved entry selected in the library.
   */
  const read = useCallback(
    (id: string) => {
      readFlow.start({ id });
    },
    [readFlow],
  );
  const options = useMemo<NativeStackNavigationOptions>(
    () => ({
      headerRight: () => <HeaderButton title={hasDraft ? "이어서 쓰기" : "새 기록"} onPress={compose} />,
      headerSearchBarOptions: {
        ref: search,
        placement: "stacked",
        placeholder: "제목 또는 내용 검색",
        headerIconColor: colors.text,
        textColor: colors.text,
        hintTextColor: colors.text,
        shouldShowHintSearchIcon: false,
        hideWhenScrolling: false,
        autoCapitalize: "none",
        /**
         * ### onChangeText
         *
         * @param event - The native search field update that starts a new result list.
         */
        onChangeText: (event) => {
          setQuery(event.nativeEvent.text);
          top();
        },
        onCancelButtonPress: () => setQuery(""),
      },
    }),
    [colors.text, compose, hasDraft, top],
  );
  useScreenOptions(options);
  const term = query.trim().toLocaleLowerCase();
  const visible = entries.filter(
    (entry) =>
      (!bookmarked || entry.bookmarked) && (!term || `${entry.title} ${entry.body}`.toLocaleLowerCase().includes(term)),
  );
  return (
    <FlatList
      ref={list}
      contentInsetAdjustmentBehavior="never"
      automaticallyAdjustContentInsets={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      data={visible}
      keyExtractor={(entry) => entry.id}
      style={{ backgroundColor: colors.card }}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View style={styles.filters}>
          <SegmentedControl
            values={["전체", "책갈피"]}
            selectedIndex={bookmarked ? 1 : 0}
            appearance={dark ? "dark" : "light"}
            onChange={(event) => {
              setBookmarked(event.nativeEvent.selectedSegmentIndex === 1);
              top();
            }}
          />
        </View>
      }
      renderItem={({ item }) => <EntryRow entry={item} onRead={read} />}
      ListEmptyComponent={
        term ? (
          <EmptyState title="검색 결과 없음" message="다른 단어로 검색해 보세요." />
        ) : bookmarked ? (
          <EmptyState title="책갈피 없음" message="기록을 열고 책갈피에 추가하면 여기에 모여요." />
        ) : (
          <EmptyState title="첫 기록을 남겨 보세요" message="작성한 글은 이 기기에 저장돼요.">
            <Button title={hasDraft ? "이어서 쓰기" : "새 기록"} onPress={compose} />
          </EmptyState>
        )
      }
    />
  );
};

const styles = StyleSheet.create({
  content: { width: "100%", maxWidth: 680, alignSelf: "center", flexGrow: 1, paddingBottom: 28 },
  filters: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 6 },
});

JournalScreen.options = { title: "기록", headerTransparent: false } as const;

export default JournalScreen;
