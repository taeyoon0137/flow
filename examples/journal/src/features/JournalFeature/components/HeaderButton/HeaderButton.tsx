/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Button, Platform, Pressable, StyleSheet, Text } from "react-native";

import { useTheme } from "@react-navigation/native";

import type { HeaderButtonProps } from "./HeaderButton.type";

/**
 * ### HeaderButton
 *
 * Uses the platform button on iOS and a text action in the Android app bar.
 *
 * @param props - Title, action and enabled state for the current screen.
 * @returns A header action that keeps its touch target when the title is short.
 */
const HeaderButton = (props: HeaderButtonProps) => {
  const { colors } = useTheme();
  if (Platform.OS !== "android") return <Button {...props} />;

  const { title, onPress, disabled } = props;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      android_ripple={{ color: colors.border }}
      disabled={disabled}
      onPress={onPress}
      style={styles.button}
    >
      <Text style={[styles.label, { color: disabled ? colors.text : colors.primary }, disabled && styles.disabled]}>
        {title}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: { minHeight: 48, minWidth: 48, paddingHorizontal: 8, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 16, fontWeight: "500" },
  disabled: { opacity: 0.38 },
});

export default HeaderButton;
