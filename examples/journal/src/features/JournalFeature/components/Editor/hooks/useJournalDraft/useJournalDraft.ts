/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AppState } from "react-native";

import { useNavigation } from "@react-navigation/native";
import { usePreventRemove } from "@taeyoon0137/flow-react-navigation";

import { useDraft } from "@/features/JournalFeature/hooks";
import { formatDate } from "@/features/JournalFeature/utils";

import type { Draft } from "@/features/JournalFeature";
import type { EditorProps } from "@/features/JournalFeature/components/Editor";

const blank: Draft = { title: "", body: "" };

/**
 * ### useJournalDraft
 *
 * Resumes saved text, batches draft writes and confirms navigation away from unsaved changes.
 *
 * @param options - The original entry and a save callback.
 * @returns Form state, autosave progress, and navigation actions.
 */
function useJournalDraft({ entry, initialDraft, onDraftChange, onSave }: EditorProps) {
  const navigation = useNavigation();
  const original = entry ?? blank;
  const stored = useDraft(entry?.id);
  const [lastSaved, setLastSaved] = useState(initialDraft);
  const [date] = useState(() => formatDate(entry?.savedAt ?? Date.now()));
  const [initial] = useState<Draft>(() => initialDraft ?? { title: original.title, body: original.body });
  const [draft, setDraft] = useState(initial);
  const busy = useRef(false);
  const confirming = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [writeFailed, setWriteFailed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { title, body } = draft;
  const dirty = title !== original.title || body !== original.body;
  const ready = dirty && !!body.trim() && !submitting && !leaving;
  const saved = dirty && stored === draft;
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    // Only local edits schedule writes. Store notifications must never trigger another editor's autosave.
    if (submitting || leaving || draft === initial) return;
    let active = true;
    /**
     * ### flush
     *
     * Writes the latest text immediately when editing pauses or the app leaves the foreground.
     *
     * @returns A promise that settles after the write and any active status update.
     */
    const flush = async () => {
      clearTimeout(pending.current);
      pending.current = undefined;
      const next = dirty ? draft : null;
      const written = await onDraftChange(next);
      if (!active) return;
      if (written === true) setLastSaved(next ?? undefined);
      setWriteFailed(written !== true);
    };
    // Clearing a draft must follow any queued write even if the editor closes before the debounce expires.
    if (dirty) pending.current = setTimeout(flush, 350);
    else flush();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active" && pending.current) flush();
    });
    return () => {
      active = false;
      clearTimeout(pending.current);
      pending.current = undefined;
      subscription.remove();
    };
  }, [draft, dirty, initial, onDraftChange, submitting, leaving]);

  usePreventRemove(dirty, ({ data }) => {
    if (busy.current || confirming.current) return;
    confirming.current = true;
    /**
     * ### leave
     *
     * Resumes the original navigation action only after persisting the user's choice.
     *
     * @param keep - True to keep the draft for later, false to discard it.
     * @returns A promise that settles after navigation resumes or the editor reports a write error.
     */
    async function leave(keep: boolean) {
      confirming.current = false;
      if (busy.current) return;
      busy.current = true;
      setLeaving(true);
      clearTimeout(pending.current);
      const written = await onDraftChange(keep ? draft : null);
      if (!navigation.isFocused()) {
        busy.current = false;
        setLeaving(false);
        return;
      }
      if (written === "retry") {
        Alert.alert("임시 저장 상태를 바꾸지 못했어요", "글은 편집기에 그대로 남아 있어요.");
      } else if (keep && written === "conflict") {
        Alert.alert(
          "임시 저장할 수 없어요",
          "다른 화면에서 기록이나 초안이 바뀌었어요. 필요한 내용을 복사한 뒤 닫아 주세요.",
        );
      } else {
        navigation.dispatch(data.action);
        return;
      }
      busy.current = false;
      setLeaving(false);
    }
    Alert.alert("작성 중인 글이 있어요", "임시 저장하면 다음에 이어서 쓸 수 있어요.", [
      { text: "임시 저장 후 닫기", onPress: () => leave(true) },
      { text: "변경 사항 버리기", style: "destructive", onPress: () => leave(false) },
      {
        text: "계속 쓰기",
        style: "cancel",
        onPress: () => {
          confirming.current = false;
        },
      },
    ]);
  });

  /**
   * ### submit
   *
   * Commits the current text once and leaves a rejected write editable.
   *
   * @returns A promise that settles after the save attempt and any retry prompt.
   */
  const submit = useCallback(async () => {
    if (!ready || busy.current || confirming.current) return;
    busy.current = true;
    clearTimeout(pending.current);
    setSubmitting(true);
    try {
      const result = await onSave({ title: title.trim() || date, body: body.trim() });
      if (!result || !navigation.isFocused()) return;
      if (result === "conflict") {
        Alert.alert(
          "기록이나 초안이 바뀌었어요",
          "다른 화면의 변경을 보호하기 위해 저장하지 않았어요. 필요한 내용을 복사한 뒤 닫아 주세요.",
        );
      } else {
        Alert.alert("기록을 저장하지 못했어요", "입력한 내용은 그대로예요. 잠시 후 다시 시도해 주세요.");
      }
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }, [ready, onSave, title, body, date, navigation]);

  const status = writeFailed
    ? "임시 저장 실패"
    : saved
      ? "임시 저장됨"
      : dirty && draft === lastSaved && stored !== draft
        ? "다른 화면에서 변경됨"
        : dirty
          ? "저장 중…"
          : "";

  return { draft, setDraft, ready, submitting, leaving, submit, status, writeFailed, close: navigation.goBack };
}

export default useJournalDraft;
