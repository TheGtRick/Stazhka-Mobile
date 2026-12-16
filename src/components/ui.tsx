import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { colors, shadow } from "@/lib/theme";

export function Button({
  title,
  onPress,
  loading,
  variant = "primary",
  disabled,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  variant?: "primary" | "secondary" | "danger";
  disabled?: boolean;
}) {
  const primary = variant === "primary" || variant === "danger";
  return (
    <Pressable
      onPress={onPress}
      disabled={loading || disabled}
      style={({ pressed }) => [
        styles.btn,
        primary ? styles.btnPrimary : styles.btnSecondary,
        variant === "danger" && { backgroundColor: colors.red },
        (pressed || loading || disabled) && { opacity: 0.6 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={primary ? "#fff" : colors.brand} />
      ) : (
        <Text style={[styles.btnText, { color: primary ? "#fff" : colors.brandDark }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label?: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor="#A89F92"
        {...props}
        style={[styles.input, props.multiline && { minHeight: 90, textAlignVertical: "top" }]}
      />
    </View>
  );
}

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && { backgroundColor: colors.brand, borderColor: colors.brand }]}
    >
      <Text style={{ color: active ? "#fff" : colors.text, fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: fg, fontSize: 11, fontWeight: "600", textAlign: "center" }}>{label}</Text>
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

// A coloured message box: info (blue), good (green), warn (amber), bad (red)
export function Banner({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "good" | "warn" | "bad";
  title?: string;
  children?: React.ReactNode;
}) {
  const map = {
    info: { bg: colors.brandLight, fg: colors.brandDark },
    good: { bg: colors.greenBg, fg: colors.green },
    warn: { bg: colors.amberBg, fg: colors.amber },
    bad: { bg: colors.redBg, fg: colors.red },
  }[tone];
  return (
    <View style={{ backgroundColor: map.bg, borderRadius: 12, padding: 12 }}>
      {title ? <Text style={{ color: map.fg, fontWeight: "700", marginBottom: children ? 4 : 0 }}>{title}</Text> : null}
      {typeof children === "string" ? (
        <Text style={{ color: map.fg, lineHeight: 19, fontSize: 13 }}>{children}</Text>
      ) : (
        children
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
  btnPrimary: { backgroundColor: colors.brand },
  btnSecondary: { backgroundColor: "#fff", borderWidth: 1.5, borderColor: colors.brand },
  btnText: { fontSize: 15, fontWeight: "600", textAlign: "center" },
  label: { fontSize: 13, color: colors.muted, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.text,
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#fff",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginRight: 8,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    ...shadow,
  },
});
