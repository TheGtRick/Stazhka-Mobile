import React from "react";
import { Modal, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { colors } from "@/lib/theme";
import { CATEGORIES, EXPERIENCE_LEVELS } from "@/lib/constants";
import { Filters, emptyFilters } from "@/lib/filters";
import { Button, Chip } from "./ui";
import { useT } from "@/lib/i18n";

function Title({ children }: { children: string }) {
  return (
    <Text style={{ fontWeight: "700", color: colors.text, marginTop: 14, marginBottom: 8 }}>{children}</Text>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap" }}>{children}</View>;
}

function Cell({ children }: { children: React.ReactNode }) {
  return <View style={{ marginBottom: 8 }}>{children}</View>;
}

export default function FilterSheet({
  visible,
  filters,
  onChange,
  onClose,
  count,
}: {
  visible: boolean;
  filters: Filters;
  onChange: (f: Filters) => void;
  onClose: () => void;
  count: number;
}) {
  const { t } = useT();
  const toggleCategory = (c: string) =>
    onChange({
      ...filters,
      categories: filters.categories.includes(c)
        ? filters.categories.filter((x) => x !== c)
        : [...filters.categories, c],
    });

  const locations: { key: Filters["location"]; label: string }[] = [
    { key: "any", label: t("Anywhere") },
    { key: "Almaty", label: t("Almaty") },
    { key: "Astana", label: t("Astana") },
    { key: "remote", label: t("Remote") },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(3,4,94,0.4)", justifyContent: "flex-end" }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View
          style={{
            backgroundColor: "#fff",
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            maxHeight: "85%",
            padding: 16,
          }}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontSize: 18, fontWeight: "800", color: colors.text }}>{t("Filters")}</Text>
            <Text style={{ color: colors.brand, fontWeight: "600" }} onPress={() => onChange(emptyFilters)}>
              {t("Reset")}
            </Text>
          </View>

          <ScrollView style={{ marginTop: 4 }} contentContainerStyle={{ paddingBottom: 12 }}>
            <Title>{t("Category")}</Title>
            <Wrap>
              {CATEGORIES.map((c) => (
                <Cell key={c}>
                  <Chip label={t(c)} active={filters.categories.includes(c)} onPress={() => toggleCategory(c)} />
                </Cell>
              ))}
            </Wrap>

            <Title>{t("Experience you have")}</Title>
            <Wrap>
              <Cell>
                <Chip
                  label={t("Any")}
                  active={filters.maxLevel === null}
                  onPress={() => onChange({ ...filters, maxLevel: null })}
                />
              </Cell>
              {EXPERIENCE_LEVELS.map((l) => (
                <Cell key={l.key}>
                  <Chip
                    label={t(l.label)}
                    active={filters.maxLevel === l.rank}
                    onPress={() => onChange({ ...filters, maxLevel: l.rank })}
                  />
                </Cell>
              ))}
            </Wrap>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {t("Shows roles that need at most this much experience.")}
            </Text>

            <Title>{t("Location")}</Title>
            <Wrap>
              {locations.map((l) => (
                <Cell key={l.key}>
                  <Chip
                    label={l.label}
                    active={filters.location === l.key}
                    onPress={() => onChange({ ...filters, location: l.key })}
                  />
                </Cell>
              ))}
            </Wrap>

            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: 14,
              }}
            >
              <Text style={{ fontWeight: "700", color: colors.text }}>{t("Paid roles only")}</Text>
              <Switch
                value={filters.paidOnly}
                onValueChange={(v) => onChange({ ...filters, paidOnly: v })}
                trackColor={{ true: colors.brand, false: "#D9D1C5" }}
              />
            </View>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: 14,
              }}
            >
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={{ fontWeight: "700", color: colors.text }}>{t("Verified employers only")}</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{t("Hide employers Stazhka has not checked yet.")}</Text>
              </View>
              <Switch
                value={filters.verifiedOnly}
                onValueChange={(v) => onChange({ ...filters, verifiedOnly: v })}
                trackColor={{ true: colors.brand, false: "#D9D1C5" }}
              />
            </View>
          </ScrollView>

          <Button title={t("Show vacancies: {n}", { n: count })} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
