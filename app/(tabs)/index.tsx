import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { supabase } from "@/lib/supabase";
import type { Vacancy } from "@/lib/types";
import { colors } from "@/lib/theme";
import { Filters, applyFilters, countActive, emptyFilters } from "@/lib/filters";
import { matchSkills } from "@/lib/match";
import { useAuth } from "@/lib/auth";
import { Chip, Field } from "@/components/ui";
import VacancyCard from "@/components/VacancyCard";
import FilterSheet from "@/components/FilterSheet";
import { useT } from "@/lib/i18n";

const TYPES = [
  { key: "all", label: "All" },
  { key: "internship", label: "Internships" },
  { key: "part-time", label: "Part-time" },
  { key: "full-time", label: "Full-time" },
];

export default function Feed() {
  const { profile } = useAuth();
  const { t } = useT();
  const [sort, setSort] = useState<"new" | "match">("new");
  const [items, setItems] = useState<Vacancy[]>([]);
  const [type, setType] = useState("all");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [sheet, setSheet] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setRefreshing(true);
    const { data, error } = await supabase
      .from("vacancies")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });
    if (error) setError(error.message);
    else {
      setError("");
      setItems((data ?? []) as Vacancy[]);
    }
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const q = search.trim().toLowerCase();
  const base = items.filter((v) => {
    if (type !== "all" && v.type !== type) return false;
    if (q && !`${v.title} ${v.company_name} ${v.category ?? ""} ${v.skills_wanted ?? ""}`.toLowerCase().includes(q))
      return false;
    return true;
  });
  let shown = applyFilters(base, filters);
  if (sort === "match" && profile?.skills) {
    const score = (v: Vacancy) => matchSkills(profile.skills, v.skills_wanted).percent ?? -1;
    shown = [...shown].sort((a, b) => score(b) - score(a));
  }
  const active = countActive(filters);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Field placeholder={t("Search role, company or skill…")} value={search} onChangeText={setSearch} />
          </View>
          <Pressable
            onPress={() => setSheet(true)}
            style={{
              height: 44,
              minWidth: 44,
              paddingHorizontal: 12,
              borderRadius: 10,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              backgroundColor: active ? colors.brand : "#fff",
              borderWidth: 1,
              borderColor: active ? colors.brand : colors.border,
            }}
          >
            <Ionicons name="options-outline" size={20} color={active ? "#fff" : colors.text} />
            {active ? <Text style={{ color: "#fff", fontWeight: "700" }}>{active}</Text> : null}
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
          {TYPES.map((x) => (
            <Chip key={x.key} label={t(x.label)} active={type === x.key} onPress={() => setType(x.key)} />
          ))}
        </ScrollView>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {t("Vacancies: {n}", { n: shown.length })}
          </Text>
          {profile?.skills ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text style={{ color: colors.muted, fontSize: 12 }}>{t("Sort:")}</Text>
              <Text
                onPress={() => setSort("new")}
                style={{ fontSize: 12, fontWeight: "700", color: sort === "new" ? colors.brand : colors.muted }}
              >
                {t("Newest")}
              </Text>
              <Text
                onPress={() => setSort("match")}
                style={{ fontSize: 12, fontWeight: "700", color: sort === "match" ? colors.brand : colors.muted }}
              >
                {t("Best match")}
              </Text>
            </View>
          ) : null}
        </View>
        {error ? <Text style={{ color: colors.red, marginBottom: 8 }}>{error}</Text> : null}
      </View>

      <FlatList
        data={shown}
        keyExtractor={(v) => v.id}
        renderItem={({ item }) => <VacancyCard v={item} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
        ListEmptyComponent={
          !refreshing ? (
            <Text style={{ color: colors.muted }}>{t("No vacancies match your search and filters.")}</Text>
          ) : null
        }
      />

      <FilterSheet
        visible={sheet}
        filters={filters}
        onChange={setFilters}
        onClose={() => setSheet(false)}
        count={shown.length}
      />
    </View>
  );
}
