import { useState } from "react";
import { Pressable, ScrollView, Switch, Text, View } from "react-native";
import { Alert } from "@/lib/alert";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import type { Profile as ProfileType } from "@/lib/types";
import { colors } from "@/lib/theme";
import { splitSkills } from "@/lib/constants";
import { openResume, pickAndUploadResume } from "@/lib/resume";
import { pickAndUploadAvatar, removeAvatarFile } from "@/lib/avatar";
import { Button } from "@/components/ui";
import { Avatar, ProgressBar, Section, SkillChips } from "@/components/extra";
import { LANGS, LangSwitcher, useT } from "@/lib/i18n";

export default function Profile() {
  const router = useRouter();
  const { session, profile, setProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const { t } = useT();

  if (!session) {
    return (
      <View style={{ padding: 24, gap: 12 }}>
        <Text style={{ color: colors.muted }}>{t("Log in or create an account to build your profile.")}</Text>
        <Button title={t("Log in / Sign up")} onPress={() => router.push("/login")} />
        <LanguageCard />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={{ padding: 24 }}>
        <Text style={{ color: colors.muted }}>{t("Loading…")}</Text>
      </View>
    );
  }

  const p = profile;
  const skills = splitSkills(p.skills);
  const checks = [
    { label: t("Add your full name"), ok: !!p.full_name?.trim() },
    { label: t("Add a short headline"), ok: !!p.headline?.trim() },
    { label: t("Write a few lines about yourself"), ok: !!p.about?.trim() },
    { label: t("Add your university and study stage"), ok: !!p.university?.trim() },
    { label: t("Add your skills"), ok: skills.length > 0 },
    { label: t("Upload your PDF resume"), ok: !!p.resume_path },
  ];
  const done = checks.filter((c) => c.ok).length;
  const pct = Math.round((done / checks.length) * 100);
  const nextStep = checks.find((c) => !c.ok);

  async function update(patch: Partial<ProfileType>) {
    const { data, error } = await supabase
      .from("profiles")
      .update(patch)
      .eq("id", session!.user.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    setProfile(data as ProfileType);
  }

  async function uploadResume() {
    setBusy(true);
    try {
      const up = await pickAndUploadResume(session!.user.id);
      if (up) await update({ resume_path: up.path, resume_name: up.name });
    } catch (e: any) {
      Alert.alert(t("Upload failed"), e.message ?? String(e));
    }
    setBusy(false);
  }

  async function changePhoto() {
    setPhotoBusy(true);
    try {
      const url = await pickAndUploadAvatar(session!.user.id);
      if (url) {
        const old = p.avatar_url;
        await update({ avatar_url: url });
        await removeAvatarFile(session!.user.id, old);
      }
    } catch (e: any) {
      Alert.alert(t("Upload failed"), e.message ?? String(e));
    }
    setPhotoBusy(false);
  }

  async function removePhoto() {
    setPhotoBusy(true);
    try {
      const old = p.avatar_url;
      await update({ avatar_url: null });
      await removeAvatarFile(session!.user.id, old);
    } catch (e: any) {
      Alert.alert(t("Could not save"), e.message ?? String(e));
    }
    setPhotoBusy(false);
  }

  async function toggleVisible(value: boolean) {
    try {
      await update({ visible_to_employers: value });
    } catch (e: any) {
      Alert.alert(t("Could not save"), e.message ?? String(e));
    }
  }

  const subtitle = [p.university, p.study_year && t(p.study_year), p.city && t(p.city)].filter(Boolean).join(" · ");

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      {/* Header */}
      <View style={{ alignItems: "center", marginBottom: 16 }}>
        <Pressable onPress={changePhoto} disabled={photoBusy} style={{ opacity: photoBusy ? 0.5 : 1 }}>
          <Avatar name={p.full_name} uri={p.avatar_url} size={84} />
          <View
            style={{
              position: "absolute",
              right: -2,
              bottom: -2,
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: colors.brand,
              borderWidth: 2,
              borderColor: colors.bg,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="camera" size={15} color="#fff" />
          </View>
        </Pressable>
        <View style={{ flexDirection: "row", gap: 16, marginTop: 6 }}>
          <Text style={{ color: colors.brand, fontWeight: "600" }} onPress={photoBusy ? undefined : changePhoto}>
            {photoBusy ? t("Uploading…") : p.avatar_url ? t("Change photo") : t("Upload photo")}
          </Text>
          {p.avatar_url && !photoBusy ? (
            <Text style={{ color: colors.muted }} onPress={removePhoto}>
              {t("Remove photo")}
            </Text>
          ) : null}
        </View>
        <Text style={{ fontSize: 22, fontWeight: "800", color: colors.text, marginTop: 10 }}>
          {p.full_name || t("Your name")}
        </Text>
        {p.headline ? (
          <Text style={{ color: colors.text, marginTop: 2, textAlign: "center" }}>{p.headline}</Text>
        ) : null}
        {subtitle ? <Text style={{ color: colors.muted, marginTop: 2, textAlign: "center" }}>{subtitle}</Text> : null}
        <View style={{ marginTop: 12, minWidth: 160 }}>
          <Button title={t("Edit profile")} variant="secondary" onPress={() => router.push("/edit-profile")} />
        </View>
      </View>

      {p.role === "employer" ? (
        <Section title={t("Employer account")}>
          <Text style={{ color: colors.muted }}>
            {t("This account is registered as an employer. Manage vacancies and applicants on the Stazhka employer website.")}
          </Text>
        </Section>
      ) : null}

      {/* Completeness */}
      {pct < 100 ? (
        <Section title={t("Profile {pct}% complete", { pct })}>
          <ProgressBar value={pct} />
          {nextStep ? (
            <Text style={{ color: colors.muted, marginTop: 8, fontSize: 13 }}>{t("Next: {step}.", { step: nextStep.label.toLowerCase() })}</Text>
          ) : null}
        </Section>
      ) : null}

      {/* About */}
      <Section title={t("About")} action={t("Edit")} onAction={() => router.push("/edit-profile")}>
        {p.about ? (
          <Text style={{ color: colors.text, lineHeight: 21 }}>{p.about}</Text>
        ) : (
          <Text style={{ color: colors.muted }}>{t("Tell employers who you are in two or three sentences.")}</Text>
        )}
      </Section>

      {/* Skills */}
      <Section title={t("Skills")} action={t("Edit")} onAction={() => router.push("/edit-profile")}>
        {skills.length ? (
          <SkillChips skills={skills} />
        ) : (
          <Text style={{ color: colors.muted }}>{t("Add the skills you want employers to see.")}</Text>
        )}
      </Section>

      {/* Resume */}
      <Section title={t("Resume")}>
        {p.resume_path ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                backgroundColor: colors.brandLight,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="document-text" size={24} color={colors.brand} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: "600" }} numberOfLines={1}>
                {p.resume_name ?? "resume.pdf"}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>{t("PDF · sent with every application")}</Text>
            </View>
            <View style={{ alignItems: "flex-end", gap: 6 }}>
              <Text
                style={{ color: colors.brand, fontWeight: "600" }}
                onPress={() => openResume(p.resume_path!).catch((e) => Alert.alert(t("Error"), e.message))}
              >
                {t("View")}
              </Text>
              <Text style={{ color: colors.brand, fontWeight: "600" }} onPress={uploadResume}>
                {t("Replace")}
              </Text>
            </View>
          </View>
        ) : (
          <View>
            <Text style={{ color: colors.muted, marginBottom: 10 }}>
              {t("Upload your resume as a PDF (up to 5 MB). It is sent to employers when you apply.")}
            </Text>
            <Button title={t("Upload PDF resume")} onPress={uploadResume} loading={busy} />
          </View>
        )}
      </Section>

      {/* CV tools */}
      <Section title={t("CV tools")}>
        <Text style={{ color: colors.muted, marginBottom: 12, lineHeight: 19 }}>
          {t("No CV yet, or not happy with it? Build one from a template, then ask the AI coach to check it.")}
        </Text>
        <View style={{ gap: 10 }}>
          <Button title={t("Build a CV from a template")} onPress={() => router.push("/cv-builder")} />
          <Button title={t("Ask the AI CV coach")} variant="secondary" onPress={() => router.push("/ai-cv")} />
        </View>
      </Section>

      {/* Privacy */}
      <Section title={t("Visible to employers")}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Text style={{ flex: 1, color: colors.muted, fontSize: 13, lineHeight: 18 }}>
            {t(
              "Let employers find you in the talent pool. They would see your profile, resume and email. It is off by default and you can turn it off at any time."
            )}
          </Text>
          <Switch
            value={p.visible_to_employers}
            onValueChange={toggleVisible}
            trackColor={{ true: colors.brand, false: "#D9D1C5" }}
          />
        </View>
      </Section>

      <LanguageCard />

      {/* Account */}
      <Section title={t("Account")}>
        <Text style={{ color: colors.muted, marginBottom: 12 }}>{p.email ?? session.user.email}</Text>
        <Button title={t("Log out")} variant="secondary" onPress={() => supabase.auth.signOut()} />
      </Section>
    </ScrollView>
  );
}

function LanguageCard() {
  const { t, lang } = useT();
  return (
    <Section title={t("Language")}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <Text style={{ color: colors.muted, flex: 1 }}>{LANGS.find((l) => l.key === lang)?.name}</Text>
        <LangSwitcher />
      </View>
    </Section>
  );
}
