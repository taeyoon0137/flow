/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Button } from "react-native";

import { EmptyState } from "@/components";

import type { RecoveryScreenProps } from "./RecoveryScreen.type";

/**
 * ### RecoveryScreen
 *
 * Keeps retry available while the journal is unavailable.
 *
 * @param props - The retry action for restoring the journal.
 * @returns A recovery action that preserves saved entries and drafts.
 */
const RecoveryScreen = ({ flow: applicationFlow }: RecoveryScreenProps) => {
  return (
    <EmptyState title="기록을 열 수 없어요" message="저장된 내용을 유지한 채 다시 시도해 주세요.">
      <Button title="다시 시도" onPress={applicationFlow.state.retry} />
    </EmptyState>
  );
};

RecoveryScreen.options = { headerShown: false, gestureEnabled: false } as const;

export default RecoveryScreen;
