import { useCallback, useEffect, useState } from "react";
import { Linking, ScrollView, Text, View } from "react-native";
import { Alert } from "@/lib/alert";
import { Ionicons } from "@expo/vector-icons";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import type { Profile, Vacancy } from "@/lib/types";
import { colors } from "@/lib/theme";
import { BEGINNER_REASONS, TYPE_LABEL, levelLabel, splitSkills } from "@/lib/constants";
import { matchSkills } from "@/lib/match";
import { openResume, pickAndUploadResume } from "@/lib/resume";
import { Badge, Banner, Button, Card, Field } from "@/components/ui";
import { RejectionNote, SkillChips, StatusSteps, Tag, VerifiedBadge } from "@/components/extra";
import { translateExperience, useT } from "@/lib/i18n";
import Translatable from "@/components/Translatable";

function Row({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 15, fontWeight: "500" }}>{value}</Text>
    </View>
  );
}

export default function VacancyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session, profile, setProfile } = useAuth();
  const { t, lang } = useT();
  const [v, setV] = useState<Vacancy | null>(null);
  type MyApp = {
    id: string;
    status: string;
    created_at?: string;
    viewed_at?: string | null;
    replied_at?: string | null;
    rejected_at?: string | null;
    rejection_reason?: string | null;
  };
  const [app, setApp] = useState<MyApp | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase
      .from("vacancies")
      .select("*")
      .eq("id", id)
      .single()
      .then(({ data }) => setV(data as Vacancy | null));
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      if (!session) {
        setApp(null);
        return;
      }
      supabase
        .from("applications")
        .select("*")
        .eq("vacancy_id", id)
        .eq("user_id", session.user.id)
        .maybeSingle()
        .then(({ data }) => setApp(data as MyApp | null));
    }, [session, id])
  );

  async function uploadResume() {
    if (!session) return null;
    const up = await pickAndUploadResume(session.user.id);
    if (!up) return null;
    const { data, error } = await supabase
      .from("profiles")
      .update({ resume_path: up.path, resume_name: up.name })
      .eq("id", session.user.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    setProfile(data as Profile);
    return up;
  }

  async function changeResume() {
    try {
      await uploadResume();
    } catch (e: any) {
      Alert.alert(t("Upload failed"), e.message ?? String(e));
    }
  }

  async function apply() {
    if (!session) {
      router.push("/login");
      return;
    }
    if (profile?.role === "employer") {
      Alert.alert(t("Employer account"), t("Employers use the Stazhka employer website, not the student app."));
      return;
    }
    setBusy(true);
    try {
      let resume = profile?.resume_path
        ? { path: profile.resume_path, name: profile.resume_name ?? "resume.pdf" }
        : null;
      if (!resume) {
        resume = await uploadResume();
        if (!resume) {
          setBusy(false);
          return; // user cancelled the file picker
        }
      }
      const { data: created, error } = await supabase
        .from("applications")
        .insert({
          user_id: session.user.id,
          vacancy_id: id,
          status: "sent",
          resume_path: resume.path,
          resume_name: resume.name,
        })
        .select("id,status,created_at,viewed_at,replied_at")
        .single();
      if (error) throw new Error(error.message);
      if (note.trim()) {
        await supabase
          .from("messages")
          .insert({ application_id: created.id, sender_id: session.user.id, body: note.trim() });
      }
      setApp(created as MyApp);
      setNote("");
    } catch (e: any) {
      Alert.alert(t("Could not apply"), e.message ?? String(e));
    }
    setBusy(false);
  }

  if (!v)
    return (
      <View style={{ padding: 16 }}>
        <Text style={{ color: colors.muted }}>{t("Loading…")}</Text>
      </View>
    );

  const skills = splitSkills(v.skills_wanted);
  const match = matchSkills(profile?.skills, v.skills_wanted);
  const reasons = BEGINNER_REASONS.filter((r) => (v.beginner_reasons ?? []).includes(r.key));

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: v.company_name }} />

      <Card>
        {v.employer_confirmed ? (
          <View style={{ alignSelf: "flex-start", marginBottom: 8 }}>
            {v.employer_verified ? (
              <Badge label={t("✓ Beginner-friendly · verified employer")} bg={colors.greenBg} fg={colors.green} />
            ) : (
              <Badge label={t("Employer says beginner-friendly · not verified yet")} bg={colors.amberBg} fg={colors.amber} />
            )}
          </View>
        ) : null}
        <Text style={{ fontSize: 22, fontWeight: "800", color: colors.text }}>{v.title}</Text>
        <Text style={{ color: colors.muted, marginBottom: 4 }}>{v.company_name}</Text>
        <View style={{ marginBottom: 10 }}>
          <VerifiedBadge verified={v.employer_verified} curated={!v.employer_id} />
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 8 }}>
          <Tag text={t(TYPE_LABEL[v.type] ?? v.type)} tone="brand" />
          {v.category ? <Tag text={t(v.category)} /> : null}
          <Tag text={v.is_remote ? t("Remote") : v.city ? t(v.city) : t("On site")} />
          <Tag text={levelLabel(v.experience_level)} tone="good" />
        </View>

        <Row label={t("Required experience")} value={translateExperience(lang, v.required_experience)} />
        <Row label={t("Pay")} value={v.pay ?? (v.is_paid ? t("Paid, amount not stated") : t("Unpaid"))} />
        <Row label={t("Duration")} value={v.duration} />
        <Row label={t("Hours per week")} value={v.hours_per_week} />
        <Row
          label={t("Employer promises a reply")}
          value={v.expected_response_days ? t("within {n} days", { n: v.expected_response_days }) : null}
        />

        {skills.length ? (
          <View style={{ marginBottom: 10 }}>
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 6 }}>{t("Useful skills")}</Text>
            <SkillChips skills={skills} />
          </View>
        ) : null}

        <Text style={{ fontWeight: "700", marginTop: 4, marginBottom: 4 }}>{t("Main tasks")}</Text>
        <Translatable text={v.tasks} style={{ color: colors.text, lineHeight: 21 }} />
      </Card>

      <View style={{ height: 12 }} />

      {/* Proof for the beginner-friendly label */}
      <Card>
        <Text style={{ fontWeight: "800", fontSize: 16, color: colors.text, marginBottom: 8 }}>
          {t("Why this role suits beginners")}
        </Text>
        {reasons.length ? (
          reasons.map((r) => (
            <View key={r.key} style={{ flexDirection: "row", gap: 10, marginBottom: 8, alignItems: "center" }}>
              <Ionicons name={r.icon as any} size={20} color={colors.green} />
              <Text style={{ color: colors.text, flex: 1 }}>{t(r.label)}</Text>
            </View>
          ))
        ) : (
          <Text style={{ color: colors.muted, marginBottom: 8 }}>
            {t("The employer has not listed details yet. Ask in the chat after you apply.")}
          </Text>
        )}
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 8, alignItems: "center" }}>
          <Ionicons name="school-outline" size={20} color={colors.green} />
          <Text style={{ color: colors.text, flex: 1 }}>{t("Asks for: {level}", { level: levelLabel(v.experience_level) })}</Text>
        </View>
        {v.expected_response_days ? (
          <View style={{ flexDirection: "row", gap: 10, marginBottom: 8, alignItems: "center" }}>
            <Ionicons name="chatbubbles-outline" size={20} color={colors.green} />
            <Text style={{ color: colors.text, flex: 1 }}>{t("Promises a reply within {n} days", { n: v.expected_response_days })}</Text>
          </View>
        ) : null}
        <Banner tone={v.employer_verified ? "good" : "warn"}>
          {v.employer_verified
            ? v.employer_id
              ? t("The employer was checked by Stazhka (company number and contact details).")
              : t("This listing was added and checked by Stazhka.")
            : t("This employer has not been checked by Stazhka yet. Be careful: never pay for a job and do not share ID documents.")}
        </Banner>
      </Card>

      <View style={{ height: 12 }} />

      {/* Skill match */}
      {match.percent !== null ? (
        <>
          <Card>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <Text style={{ fontWeight: "800", fontSize: 16, color: colors.text }}>{t("Your skill match")}</Text>
              {session ? (
                <Text style={{ fontWeight: "800", fontSize: 18, color: match.percent >= 60 ? colors.green : colors.brand }}>
                  {match.percent}%
                </Text>
              ) : null}
            </View>
            {session && profile?.skills ? (
              <>
                {match.matched.length ? (
                  <View style={{ marginBottom: 6 }}>
                    <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>{t("You have")}</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                      {match.matched.map((m) => (
                        <Tag key={m} text={"✓ " + m} tone="good" />
                      ))}
                    </View>
                  </View>
                ) : null}
                {match.missing.length ? (
                  <View>
                    <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>{t("Not on your profile yet")}</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                      {match.missing.map((m) => (
                        <Tag key={m} text={m} />
                      ))}
                    </View>
                    <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                      {t("Add a skill only if you really have it.")}{" "}
                      <Text style={{ color: colors.brand, fontWeight: "700" }} onPress={() => router.push("/edit-profile")}>
                        {t("Edit profile")}
                      </Text>
                    </Text>
                  </View>
                ) : null}
              </>
            ) : (
              <Text style={{ color: colors.muted }}>
                {session ? t("Add your skills to your profile to see how well you match.") : t("Log in and add your skills to see how well you match.")}{" "}
                <Text
                  style={{ color: colors.brand, fontWeight: "700" }}
                  onPress={() => router.push(session ? "/edit-profile" : "/login")}
                >
                  {session ? t("Edit profile") : t("Log in")}
                </Text>
              </Text>
            )}
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 8 }}>
              {t("A simple comparison of the skills you listed with the skills the employer listed. It is advice, not a decision.")}
            </Text>
          </Card>
          <View style={{ height: 12 }} />
        </>
      ) : null}

      {session && profile?.role !== "employer" ? (
        <>
          <Button
            title={t("✨ Check my CV for this role")}
            variant="secondary"
            onPress={() =>
              router.push({ pathname: "/ai-cv", params: { vacancy: v.id, title: v.title, t: String(Date.now()) } })
            }
          />
          <View style={{ height: 12 }} />
        </>
      ) : null}

      {app ? (
        <Card>
          <Text style={{ fontWeight: "700", fontSize: 15, color: colors.text }}>{t("Your application")}</Text>
          <StatusSteps
            status={app.status}
            dates={{ sent: app.created_at, viewed: app.viewed_at, replied: app.replied_at, rejected: app.rejected_at }}
          />
          {app.status === "rejected" ? <RejectionNote reason={app.rejection_reason} date={app.rejected_at} /> : null}
          <View style={{ marginTop: 16, gap: 10 }}>
            <Button title={t("Open chat with employer")} onPress={() => router.push(`/chat/${app.id}`)} />
            <Button title={t("All my applications")} variant="secondary" onPress={() => router.push("/applications")} />
          </View>
        </Card>
      ) : (
        <Card>
          <Text style={{ fontWeight: "700", fontSize: 15, color: colors.text, marginBottom: 10 }}>
            {t("Apply for this role")}
          </Text>

          {session && profile?.role !== "employer" ? (
            <>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: "#FBF8F4",
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 12,
                  gap: 10,
                }}
              >
                <Ionicons name="document-text-outline" size={22} color={colors.brand} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: "600" }} numberOfLines={1}>
                    {profile?.resume_path ? profile.resume_name ?? "resume.pdf" : t("No resume yet")}
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>
                    {profile?.resume_path
                      ? t("This PDF will be sent with your application.")
                      : t("Choose a PDF when you tap Apply.")}
                  </Text>
                </View>
                {profile?.resume_path ? (
                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    <Text
                      style={{ color: colors.brand, fontWeight: "600" }}
                      onPress={() => openResume(profile.resume_path!).catch((e) => Alert.alert(t("Error"), e.message))}
                    >
                      {t("View")}
                    </Text>
                    <Text style={{ color: colors.brand, fontWeight: "600" }} onPress={changeResume}>
                      {t("Change")}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Field
                label={t("Message to the employer (optional)")}
                placeholder={t("Say hello and why this role fits you…")}
                multiline
                value={note}
                onChangeText={setNote}
              />
              <Button title={profile?.resume_path ? t("Apply") : t("Choose PDF and apply")} onPress={apply} loading={busy} />
            </>
          ) : session && profile?.role === "employer" ? (
            <Text style={{ color: colors.muted }}>
              {t("This is an employer account. Use the Stazhka employer website to manage vacancies.")}
            </Text>
          ) : (
            <Button title={t("Log in to apply")} onPress={() => router.push("/login")} />
          )}

          {v.contact_link ? (
            <View style={{ marginTop: 10 }}>
              <Button title={t("Original posting")} variant="secondary" onPress={() => Linking.openURL(v.contact_link!)} />
            </View>
          ) : null}
        </Card>
      )}
    </ScrollView>
  );
}
