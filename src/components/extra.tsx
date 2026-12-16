import React, { useState } from "react";
import { Image, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@/lib/theme";
import { Card } from "./ui";
import { formatDate, translateKnown, useT } from "@/lib/i18n";
import Translatable from "./Translatable";

export function Avatar({ name, size = 72, uri }: { name?: string | null; size?: number; uri?: string | null }) {
  const [broken, setBroken] = useState(false);
  if (uri && !broken) {
    return (
      <Image
        source={{ uri }}
        onError={() => setBroken(true)}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.brandLight }}
      />
    );
  }
  const initials =
    (name ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0].toUpperCase())
      .join("") || "?";
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.brandLight,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: colors.brandDark, fontWeight: "800", fontSize: size * 0.36 }}>{initials}</Text>
    </View>
  );
}

export function Section({
  title,
  action,
  onAction,
  children,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  children: React.ReactNode;
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
          <Text style={{ fontWeight: "700", fontSize: 15, color: colors.text }}>{title}</Text>
          {action ? (
            <Text style={{ color: colors.brand, fontWeight: "600" }} onPress={onAction}>
              {action}
            </Text>
          ) : null}
        </View>
        {children}
      </Card>
    </View>
  );
}

export function Tag({ text, tone = "neutral" }: { text: string; tone?: "neutral" | "good" | "brand" }) {
  const bg = tone === "good" ? colors.greenBg : tone === "brand" ? colors.brandLight : "#F1ECE4";
  const fg = tone === "good" ? colors.green : tone === "brand" ? colors.brandDark : colors.text;
  return (
    <View
      style={{
        backgroundColor: bg,
        borderRadius: 6,
        paddingHorizontal: 8,
        paddingVertical: 4,
        marginRight: 6,
        marginBottom: 6,
      }}
    >
      <Text style={{ fontSize: 12, color: fg }}>{text}</Text>
    </View>
  );
}

export function SkillChips({ skills }: { skills: string[] }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
      {skills.map((s) => (
        <Tag key={s} text={s} tone="brand" />
      ))}
    </View>
  );
}

const fmt = (d?: string | null) =>
  d ? formatDate(d) : "";

export function StatusSteps({
  status,
  dates,
}: {
  status: string;
  dates?: { sent?: string | null; viewed?: string | null; replied?: string | null; rejected?: string | null };
}) {
  const { t } = useT();
  const rejected = status === "rejected";
  // The last step is the employer's answer: "Replied" or "Not selected".
  const steps = [
    { k: "sent", l: t("Sent"), d: dates?.sent },
    { k: "viewed", l: t("Viewed"), d: dates?.viewed },
    rejected
      ? { k: "rejected", l: t("Not selected"), d: dates?.rejected }
      : { k: "replied", l: t("Replied"), d: dates?.replied },
  ];
  const current = steps.findIndex((s) => s.k === status);
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", marginTop: 12 }}>
      {steps.map((s, i) => {
        const done = i <= current;
        return (
          <React.Fragment key={s.k}>
            <View style={{ alignItems: "center", width: 64 }}>
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 10,
                  backgroundColor: done ? (i === 2 ? (rejected ? colors.red : colors.green) : colors.brand) : "#E8E0D5",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {done ? <Ionicons name="checkmark" size={13} color="#fff" /> : null}
              </View>
              <Text style={{ fontSize: 11, marginTop: 4, color: done ? colors.text : colors.muted, fontWeight: done ? "600" : "400" }}>
                {s.l}
              </Text>
              <Text style={{ fontSize: 10, color: colors.muted, minHeight: 13 }}>{done ? fmt(s.d) : ""}</Text>
            </View>
            {i < steps.length - 1 ? (
              <View
                style={{
                  flex: 1,
                  height: 3,
                  borderRadius: 2,
                  marginTop: 8,
                  backgroundColor: i < current ? colors.brand : "#E8E0D5",
                }}
              />
            ) : null}
          </React.Fragment>
        );
      })}
    </View>
  );
}

// Green check for employers an admin has verified; softer text for unverified ones.
export function VerifiedBadge({ verified, curated }: { verified?: boolean; curated?: boolean }) {
  const { t } = useT();
  if (!verified) return null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Ionicons name="shield-checkmark" size={14} color={colors.green} />
      <Text style={{ color: colors.green, fontSize: 12, fontWeight: "600" }}>
        {curated ? t("Checked by Stazhka") : t("Verified employer")}
      </Text>
    </View>
  );
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <View style={{ height: 8, backgroundColor: "#E8E0D5", borderRadius: 4, overflow: "hidden" }}>
      <View
        style={{
          width: `${Math.max(0, Math.min(100, value))}%`,
          height: 8,
          backgroundColor: value >= 100 ? colors.green : colors.brand,
        }}
      />
    </View>
  );
}

export function SkillsInput({
  value,
  onChange,
}: {
  value: string[];
  onChange: (v: string[]) => void;
}) {
  const { t } = useT();
  const [text, setText] = useState("");

  function add() {
    const items = text
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!items.length) return;
    const next = [...value];
    items.forEach((i) => {
      if (!next.some((x) => x.toLowerCase() === i.toLowerCase())) next.push(i);
    });
    onChange(next);
    setText("");
  }

  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ fontSize: 13, color: colors.muted, marginBottom: 4 }}>{t("Skills")}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={add}
          placeholder={t("Type a skill, for example Excel")}
          placeholderTextColor="#A89F92"
          returnKeyType="done"
          style={{
            flex: 1,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: "#fff",
            borderRadius: 10,
            paddingHorizontal: 12,
            paddingVertical: 10,
            fontSize: 15,
            color: colors.text,
          }}
        />
        <Pressable
          onPress={add}
          style={{
            backgroundColor: colors.brand,
            borderRadius: 10,
            paddingHorizontal: 16,
            justifyContent: "center",
          }}
        >
          <Text style={{ color: "#fff", fontWeight: "600" }}>{t("Add")}</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 10 }}>
        {value.map((s) => (
          <Pressable
            key={s}
            onPress={() => onChange(value.filter((x) => x !== s))}
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: colors.brandLight,
              borderRadius: 999,
              paddingHorizontal: 10,
              paddingVertical: 5,
              marginRight: 6,
              marginBottom: 6,
            }}
          >
            <Text style={{ color: colors.brandDark, fontSize: 13 }}>{s}</Text>
            <Ionicons name="close" size={14} color={colors.brandDark} style={{ marginLeft: 4 }} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// Shown to the student when the employer answered "Not selected".
export function RejectionNote({ reason, date }: { reason?: string | null; date?: string | null }) {
  const { t, lang } = useT();
  return (
    <View style={{ backgroundColor: colors.redBg, borderRadius: 12, padding: 12, marginTop: 12 }}>
      <Text style={{ color: colors.red, fontWeight: "700", marginBottom: 4 }}>
        {t("Not selected this time")}
        {date ? ` · ${fmt(date)}` : ""}
      </Text>
      {reason ? (
        <View>
          <Text style={{ color: colors.text, fontWeight: "600", fontSize: 13 }}>{t("Employer's reason:")}</Text>
          {translateKnown(lang, reason) !== reason ? (
            <Text style={{ color: colors.text, lineHeight: 19, fontSize: 13 }}>{translateKnown(lang, reason)}</Text>
          ) : (
            <Translatable text={reason} style={{ color: colors.text, lineHeight: 19, fontSize: 13 }} />
          )}
        </View>
      ) : null}
      <Text style={{ color: colors.muted, lineHeight: 18, fontSize: 12, marginTop: 6 }}>
        {t("Thank you for applying. Use this answer to improve your CV in the AI CV tab and keep going.")}
      </Text>
    </View>
  );
}
