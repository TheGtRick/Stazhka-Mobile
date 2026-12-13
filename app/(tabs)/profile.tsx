import { useState } from "react";
import { ScrollView, Switch, Text, View } from "react-native";
import { Alert } from "@/lib/alert";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import type { Profile as ProfileType } from "@/lib/types";
import { colors } from "@/lib/theme";
import { splitSkills } from "@/lib/constants";
import { openResume, pickAndUploadResume } from "@/lib/resume";
import { Button } from "@/components/ui";
import { Avatar, ProgressBar, Section, SkillChips } from "@/components/extra";

export default function Profile() {
  const router = useRouter();
  const { session, profile, setProfile } = useAuth();
  const [busy, setBusy] = useState(false);

  if (!session) {
    return (
      <View style={{ padding: 24, gap: 12 }}>
        <Text style={{ color: colors.muted }}>Log in or create an account to build your profile.</Text>
        <Button title="Log in / Sign up" onPress={() => router.push("/login")} />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={{ padding: 24 }}>
        <Text style={{ color: colors.muted }}>Loading…</Text>
      </View>
    );
  }

  const p = profile;
  const skills = splitSkills(p.skills);
  const checks = [
    { label: "Add your full name", ok: !!p.full_name?.trim() },
    { label: "Add a short headline", ok: !!p.headline?.trim() },
    { label: "Write a few lines about yourself", ok: !!p.about?.trim() },
    { label: "Add your university and study stage", ok: !!p.university?.trim() },
    { label: "Add your skills", ok: skills.length > 0 },
    { label: "Upload your PDF resume", ok: !!p.resume_path },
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
      Alert.alert("Upload failed", e.message ?? String(e));
    }
    setBusy(false);
  }

  async function toggleVisible(value: boolean) {
    try {
      await update({ visible_to_employers: value });
    } catch (e: any) {
      Alert.alert("Could not save", e.message ?? String(e));
    }
  }

  const subtitle = [p.university, p.study_year, p.city].filter(Boolean).join(" · ");

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      {/* Header */}
      <View style={{ alignItems: "center", marginBottom: 16 }}>
        <Avatar name={p.full_name} size={84} />
        <Text style={{ fontSize: 22, fontWeight: "800", color: colors.text, marginTop: 10 }}>
          {p.full_name || "Your name"}
        </Text>
        {p.headline ? (
          <Text style={{ color: colors.text, marginTop: 2, textAlign: "center" }}>{p.headline}</Text>
        ) : null}
        {subtitle ? <Text style={{ color: colors.muted, marginTop: 2, textAlign: "center" }}>{subtitle}</Text> : null}
        <View style={{ marginTop: 12, width: 160 }}>
          <Button title="Edit profile" variant="secondary" onPress={() => router.push("/edit-profile")} />
        </View>
      </View>

      {p.role === "employer" ? (
        <Section title="Employer account">
          <Text style={{ color: colors.muted }}>
            This account is registered as an employer. Manage vacancies and applicants on the Stazhka employer
            website.
          </Text>
        </Section>
      ) : null}

      {/* Completeness */}
      {pct < 100 ? (
        <Section title={`Profile ${pct}% complete`}>
          <ProgressBar value={pct} />
          {nextStep ? (
            <Text style={{ color: colors.muted, marginTop: 8, fontSize: 13 }}>Next: {nextStep.label.toLowerCase()}.</Text>
          ) : null}
        </Section>
      ) : null}

      {/* About */}
      <Section title="About" action="Edit" onAction={() => router.push("/edit-profile")}>
        {p.about ? (
          <Text style={{ color: colors.text, lineHeight: 21 }}>{p.about}</Text>
        ) : (
          <Text style={{ color: colors.muted }}>Tell employers who you are in two or three sentences.</Text>
        )}
      </Section>

      {/* Skills */}
      <Section title="Skills" action="Edit" onAction={() => router.push("/edit-profile")}>
        {skills.length ? (
          <SkillChips skills={skills} />
        ) : (
          <Text style={{ color: colors.muted }}>Add the skills you want employers to see.</Text>
        )}
      </Section>

      {/* Resume */}
      <Section title="Resume">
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
              <Text style={{ color: colors.muted, fontSize: 12 }}>PDF · sent with every application</Text>
            </View>
            <View style={{ alignItems: "flex-end", gap: 6 }}>
              <Text
                style={{ color: colors.brand, fontWeight: "600" }}
                onPress={() => openResume(p.resume_path!).catch((e) => Alert.alert("Error", e.message))}
              >
                View
              </Text>
              <Text style={{ color: colors.brand, fontWeight: "600" }} onPress={uploadResume}>
                Replace
              </Text>
            </View>
          </View>
        ) : (
          <View>
            <Text style={{ color: colors.muted, marginBottom: 10 }}>
              Upload your resume as a PDF (up to 5 MB). It is sent to employers when you apply.
            </Text>
            <Button title="Upload PDF resume" onPress={uploadResume} loading={busy} />
          </View>
        )}
      </Section>

      {/* CV tools */}
      <Section title="CV tools">
        <Text style={{ color: colors.muted, marginBottom: 12, lineHeight: 19 }}>
          No CV yet, or not happy with it? Build one from a template, then ask the AI coach to check it.
        </Text>
        <View style={{ gap: 10 }}>
          <Button title="Build a CV from a template" onPress={() => router.push("/cv-builder")} />
          <Button title="Ask the AI CV coach" variant="secondary" onPress={() => router.push("/ai-cv")} />
        </View>
      </Section>

      {/* Privacy */}
      <Section title="Visible to employers">
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Text style={{ flex: 1, color: colors.muted, fontSize: 13, lineHeight: 18 }}>
            Let employers find you in the talent pool. They would see your profile, resume and email. It is off
            by default and you can turn it off at any time.
          </Text>
          <Switch
            value={p.visible_to_employers}
            onValueChange={toggleVisible}
            trackColor={{ true: colors.brand, false: "#D9D1C5" }}
          />
        </View>
      </Section>

      {/* Account */}
      <Section title="Account">
        <Text style={{ color: colors.muted, marginBottom: 12 }}>{p.email ?? session.user.email}</Text>
        <Button title="Log out" variant="secondary" onPress={() => supabase.auth.signOut()} />
      </Section>
    </ScrollView>
  );
}
