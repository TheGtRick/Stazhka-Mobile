import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { Alert } from "@/lib/alert";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import type { Profile } from "@/lib/types";
import { colors } from "@/lib/theme";
import { CITIES, STAGES, splitSkills } from "@/lib/constants";
import { Button, Chip, Field } from "@/components/ui";
import { SkillsInput } from "@/components/extra";
import { useT } from "@/lib/i18n";

export default function EditProfile() {
  const router = useRouter();
  const { session, profile, setProfile } = useAuth();
  const { t } = useT();
  const [form, setForm] = useState({
    full_name: "",
    headline: "",
    about: "",
    university: "",
    study_year: "4th year",
    city: "Almaty",
  });
  const [skills, setSkills] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setForm({
      full_name: profile.full_name ?? "",
      headline: profile.headline ?? "",
      about: profile.about ?? "",
      university: profile.university ?? "",
      study_year: profile.study_year ?? "4th year",
      city: profile.city ?? "Almaty",
    });
    setSkills(splitSkills(profile.skills));
  }, [profile]);

  const set = (k: keyof typeof form) => (v: string) => setForm({ ...form, [k]: v });

  async function save() {
    if (!session) return;
    if (!form.full_name.trim()) {
      Alert.alert(t("Name needed"), t("Please enter your full name."));
      return;
    }
    setSaving(true);
    const { data, error } = await supabase
      .from("profiles")
      .update({
        full_name: form.full_name.trim(),
        headline: form.headline.trim() || null,
        about: form.about.trim() || null,
        university: form.university.trim() || null,
        study_year: form.study_year,
        city: form.city,
        skills: skills.join(", ") || null,
      })
      .eq("id", session.user.id)
      .select()
      .single();
    setSaving(false);
    if (error) {
      Alert.alert(t("Could not save"), error.message);
      return;
    }
    setProfile(data as Profile);
    router.back();
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Field label={t("Full name")} value={form.full_name} onChangeText={set("full_name")} />
        <Field
          label={t("Headline")}
          placeholder={t("Final-year marketing student looking for an internship")}
          value={form.headline}
          onChangeText={set("headline")}
        />
        <Field
          label={t("About you")}
          placeholder={t("Two or three sentences about your interests and what you want to learn.")}
          multiline
          value={form.about}
          onChangeText={set("about")}
        />
        <Field label={t("University")} placeholder={t("SDU University")} value={form.university} onChangeText={set("university")} />

        <Text style={{ fontSize: 13, color: colors.muted, marginBottom: 6 }}>{t("Study stage")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 4 }}>
          {STAGES.map((s) => (
            <View key={s} style={{ marginBottom: 8 }}>
              <Chip label={t(s)} active={form.study_year === s} onPress={() => set("study_year")(s)} />
            </View>
          ))}
        </View>

        <Text style={{ fontSize: 13, color: colors.muted, marginBottom: 6, marginTop: 6 }}>{t("City")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 12 }}>
          {CITIES.map((c) => (
            <View key={c} style={{ marginBottom: 8 }}>
              <Chip label={t(c)} active={form.city === c} onPress={() => set("city")(c)} />
            </View>
          ))}
        </View>

        <SkillsInput value={skills} onChange={setSkills} />

        <Button title={t("Save changes")} onPress={save} loading={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
