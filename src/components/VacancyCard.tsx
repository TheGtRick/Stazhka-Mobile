import React from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import type { Vacancy } from "@/lib/types";
import { colors } from "@/lib/theme";
import { TYPE_LABEL, levelLabel } from "@/lib/constants";
import { matchSkills } from "@/lib/match";
import { useAuth } from "@/lib/auth";
import { Badge, Card } from "./ui";
import { Tag, VerifiedBadge } from "./extra";
import { useT } from "@/lib/i18n";

export default function VacancyCard({ v }: { v: Vacancy }) {
  const router = useRouter();
  const { profile } = useAuth();
  const { t } = useT();
  const match = profile?.skills ? matchSkills(profile.skills, v.skills_wanted) : null;
  return (
    <Pressable onPress={() => router.push(`/vacancy/${v.id}`)} style={{ marginBottom: 12 }}>
      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
          <View style={{ flex: 1 }}>
            {v.employer_confirmed ? (
              <View style={{ alignSelf: "flex-start", marginBottom: 6 }}>
                <Badge
                  label={v.employer_verified ? t("✓ Beginner-friendly") : t("Beginner-friendly (unverified)")}
                  bg={v.employer_verified ? colors.greenBg : colors.amberBg}
                  fg={v.employer_verified ? colors.green : colors.amber}
                />
              </View>
            ) : null}
            <Text style={{ fontSize: 17, fontWeight: "800", color: colors.text }}>{v.title}</Text>
            <Text style={{ color: colors.muted, marginTop: 2 }}>
              {v.company_name}
              {v.category ? ` · ${t(v.category)}` : ""}
            </Text>
            <View style={{ marginTop: 4 }}>
              <VerifiedBadge verified={v.employer_verified} curated={!v.employer_id} />
            </View>
          </View>
          {match && match.percent !== null ? (
            <View style={{ alignItems: "center", minWidth: 52 }}>
              <Text style={{ fontSize: 18, fontWeight: "800", color: match.percent >= 60 ? colors.green : colors.brand }}>
                {match.percent}%
              </Text>
              <Text style={{ fontSize: 10, color: colors.muted }}>{t("match")}</Text>
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 10 }}>
          <Tag text={t(TYPE_LABEL[v.type] ?? v.type)} tone="brand" />
          <Tag text={v.is_remote ? t("Remote") : v.city ? t(v.city) : t("On site")} />
          <Tag text={v.pay ?? (v.is_paid ? t("Paid") : t("Unpaid"))} />
          <Tag text={levelLabel(v.experience_level)} tone="good" />
        </View>
        {v.expected_response_days ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 }}>
            <Ionicons name="chatbubbles-outline" size={13} color={colors.muted} />
            <Text style={{ color: colors.muted, fontSize: 12 }}>{t("Reply promised within {n} days", { n: v.expected_response_days })}</Text>
          </View>
        ) : null}
      </Card>
    </Pressable>
  );
}
