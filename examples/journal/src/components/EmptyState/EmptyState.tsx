/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { StyleSheet, Text, View } from "react-native";

import { useTheme } from "@react-navigation/native";

import type { EmptyStateProps } from "./EmptyState.type";

/**
 * ### EmptyState
 *
 * Shows the next available action in the current navigation theme.
 *
 * @param props - Explanation and optional recovery action.
 * @returns A readable empty state that works with both system appearances.
 */
const EmptyState = ({ title, message, children }: EmptyStateProps) => {
  const { colors } = useTheme();
  return (
    <View style={styles.center}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
        {title}
      </Text>
      <Text style={[styles.message, { color: colors.text }]}>{message}</Text>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 50,
    gap: 12,
  },
  title: { textAlign: "center", fontSize: 21, fontWeight: "600" },
  message: { textAlign: "center", fontSize: 16, lineHeight: 24, opacity: 0.7 },
});

export default EmptyState;
