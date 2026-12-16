import { useCallback, useEffect, useState } from "react";
import { Linking, ScrollView, Text, View } from "react-native";
import { Alert } from "@/lib/alert";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import type { Application, AppStatus, Profile, Vacancy } from "@/lib/types";
import { colors } from "@/lib/theme";
import { BEGINNER_REASONS, CATEGORIES, EXPERIENCE_LEVELS } from "@/lib/constants";
import { employerSignals } from "@/lib/verify";
import { openResume } from "@/lib/resume";
import { Badge, Button, Card, Chip, Field } from "@/components/ui";
import { tr, useT } from "@/lib/i18n";
import AdminInvites from "@/components/AdminInvites";

const empty = {
  title: "",
  company_name: "",
  type: "internship",
  category: "Marketing",
  is_remote: false,
  is_paid: true,
  city: "Almaty",
  required_experience: "No experience required",
  experience_level: "none",
  tasks: "",
  pay: "",
  duration: "",
  skills_wanted: "",
  contact_link: "",
  employer_confirmed: true,
  hours_per_week: "",
  beginner_reasons: [] as string[],
};

const STATUS_LABEL: Record<AppStatus, string> = { sent: "Sent", viewed: "Viewed", replied: "Replied", rejected: "Not selected" };
const VERIFY_LABEL: Record<string, string> = {
  unverified: "Not verified yet",
  pending: "Waiting for review",
  verified: "Verified employer",
  rejected: "Not approved",
};

function AppRow({ a, onChange }: { a: Application; onChange: () => void }) {
  const router = useRouter();
  const { t } = useT();
  const [note, setNote] = useState(a.note ?? "");

  async function update(patch: { status?: AppStatus; note?: string }) {
    const { error } = await supabase.from("applications").update(patch).eq("id", a.id);
    if (error) Alert.alert(t("Error"), error.message);
    else onChange();
  }

  return (
    <View style={{ marginBottom: 12 }}>
      <Card>
        <Text style={{ fontWeight: "700", color: colors.text }}>
          {a.vacancies?.title} · {a.vacancies?.company_name}
        </Text>
        <Text style={{ color: colors.muted, marginTop: 2 }}>
          {a.profiles?.full_name} · {a.profiles?.university || "—"}
        </Text>
        <Text style={{ color: colors.muted, fontSize: 12 }}>{a.profiles?.email}</Text>
        <View style={{ flexDirection: "row", gap: 16, marginTop: 6 }}>
          {a.resume_path ? (
            <Text
              style={{ color: colors.brand, fontWeight: "600" }}
              onPress={() => openResume(a.resume_path!).catch((e) => Alert.alert(t("Error"), e.message))}
            >
              {t("Open resume")}
            </Text>
          ) : (
            <Text style={{ color: colors.muted }}>{t("No resume")}</Text>
          )}
          <Text style={{ color: colors.brand, fontWeight: "600" }} onPress={() => router.push(`/chat/${a.id}`)}>
            {t("Open chat")}
          </Text>
        </View>
        <View style={{ flexDirection: "row", marginTop: 10 }}>
          {(["sent", "viewed", "replied", "rejected"] as AppStatus[]).map((s) => (
            <Chip key={s} label={t(STATUS_LABEL[s])} active={a.status === s} onPress={() => update({ status: s })} />
          ))}
        </View>
        <Field placeholder={t("Note shown to the student (optional)")} value={note} onChangeText={setNote} />
        <Button
          title={t("Save note")}
          variant="secondary"
          onPress={() => update({ note })}
          disabled={note === (a.note ?? "")}
        />
      </Card>
    </View>
  );
}

async function openEmployerDoc(path: string) {
  const { data, error } = await supabase.storage.from("employer-docs").createSignedUrl(path, 600);
  if (error || !data?.signedUrl) throw new Error(error?.message ?? tr("Could not open the file."));
  await Linking.openURL(data.signedUrl);
}

function EmployerRow({ e, onChange }: { e: Profile; onChange: () => void }) {
  const { t } = useT();
  const [note, setNote] = useState(e.verification_note ?? "");
  const signals = employerSignals(e);
  const st = e.verification_status;
  const tone =
    st === "verified"
      ? { bg: colors.greenBg, fg: colors.green }
      : st === "pending"
      ? { bg: colors.amberBg, fg: colors.amber }
      : st === "rejected"
      ? { bg: colors.redBg, fg: colors.red }
      : { bg: "#EFE9E0", fg: "#5B5348" };

  async function decide(status: "verified" | "rejected" | "unverified") {
    if (status === "rejected" && !note.trim()) {
      Alert.alert(t("Add a reason"), t("Write a short reason so the employer knows what to fix."));
      return;
    }
    const { error } = await supabase
      .from("profiles")
      .update({ verification_status: status, verification_note: note.trim() || null })
      .eq("id", e.id);
    if (error) Alert.alert(t("Error"), error.message);
    else onChange();
  }

  return (
    <View style={{ marginBottom: 12 }}>
      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "800", color: colors.text, fontSize: 16 }}>{e.company_name || t("(no company name)")}</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {e.full_name} · {e.email}
            </Text>
          </View>
          <Badge label={t(VERIFY_LABEL[st] ?? st)} bg={tone.bg} fg={tone.fg} />
        </View>
        <View style={{ marginTop: 8 }}>
          <Text style={{ color: colors.text }}>{t("BIN")}: {e.company_bin || "—"}</Text>
          <Text style={{ color: colors.text }}>{t("Website")}: {e.company_website || "—"}</Text>
          <Text style={{ color: colors.text }}>{t("Phone")}: {e.company_phone || "—"}</Text>
        </View>
        <View style={{ marginTop: 8, gap: 4 }}>
          {signals.map((sg, i) => (
            <Text key={i} style={{ fontSize: 12, color: sg.ok === true ? colors.green : sg.ok === false ? colors.red : colors.muted }}>
              {sg.ok === true ? "✓ " : sg.ok === false ? "✗ " : "• "}
              {t(sg.text, sg.vars)}
            </Text>
          ))}
        </View>
        {e.verification_doc_path ? (
          <Text
            style={{ color: colors.brand, fontWeight: "700", marginTop: 8 }}
            onPress={() => openEmployerDoc(e.verification_doc_path!).catch((x) => Alert.alert(t("Error"), x.message))}
          >
            {t("Open uploaded document")}
          </Text>
        ) : null}
        <View style={{ marginTop: 10 }}>
          <Field placeholder={t("Note shown to the employer (needed to reject)")} value={note} onChangeText={setNote} />
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Button title={t("Approve")} onPress={() => decide("verified")} disabled={st === "verified"} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title={t("Reject")} variant="danger" onPress={() => decide("rejected")} disabled={st === "rejected"} />
          </View>
        </View>
        {st === "verified" ? (
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 8 }} onPress={() => decide("unverified")}>
            {t("Remove verification")}
          </Text>
        ) : null}
      </Card>
    </View>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 4 }}>{children}</View>;
}

export default function Admin() {
  const router = useRouter();
  const { profile, loading } = useAuth();
  const { t } = useT();
  const [tab, setTab] = useState<"apps" | "vacancies" | "employers" | "invites">("employers");
  const [employers, setEmployers] = useState<Profile[]>([]);
  const [vacancies, setVacancies] = useState<Vacancy[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [form, setForm] = useState<any>(empty);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    const v = await supabase.from("vacancies").select("*").order("created_at", { ascending: false });
    setVacancies((v.data ?? []) as Vacancy[]);
    const a = await supabase
      .from("applications")
      .select("*, vacancies(title, company_name), profiles(full_name, email, university)")
      .order("created_at", { ascending: false });
    setApps((a.data ?? []) as Application[]);
    const e = await supabase.from("profiles").select("*").eq("role", "employer").order("verification_submitted_at", { ascending: false, nullsFirst: false });
    const order: Record<string, number> = { pending: 0, unverified: 1, rejected: 2, verified: 3 };
    setEmployers(((e.data ?? []) as Profile[]).sort((x, y) => order[x.verification_status] - order[y.verification_status]));
  }, []);

  useEffect(() => {
    if (!loading && !profile?.is_admin) router.replace("/");
    if (profile?.is_admin) reload();
  }, [loading, profile, reload, router]);

  async function addVacancy() {
    if (!form.title || !form.company_name || !form.tasks) {
      Alert.alert(t("Missing info"), t("Title, company and tasks are required."));
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("vacancies").insert({
      ...form,
      city: form.is_remote ? null : form.city || null,
      pay: form.pay || null,
      hours_per_week: form.hours_per_week || null,
      duration: form.duration || null,
      skills_wanted: form.skills_wanted || null,
      contact_link: form.contact_link || null,
    });
    setBusy(false);
    if (error) Alert.alert(t("Error"), error.message);
    else {
      setForm(empty);
      Alert.alert(t("Added"), t("Vacancy is live."));
      reload();
    }
  }

  async function toggle(v: Vacancy) {
    await supabase.from("vacancies").update({ is_active: !v.is_active }).eq("id", v.id);
    reload();
  }

  if (!profile?.is_admin) return null;
  const set = (k: string) => (val: any) => setForm({ ...form, [k]: val });

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 12 }}>
        <Chip label={t("Employers ({n} to review)", { n: employers.filter((x) => x.verification_status === "pending").length })} active={tab === "employers"} onPress={() => setTab("employers")} />
        <Chip label={t("Applications ({n})", { n: apps.length })} active={tab === "apps"} onPress={() => setTab("apps")} />
        <Chip label={t("Vacancies")} active={tab === "vacancies"} onPress={() => setTab("vacancies")} />
        <Chip label={t("Invitations")} active={tab === "invites"} onPress={() => setTab("invites")} />
      </View>

      {tab === "invites" && <AdminInvites />}

      {tab === "employers" &&
        (employers.length === 0 ? (
          <Text style={{ color: colors.muted }}>{t("No employer accounts yet.")}</Text>
        ) : (
          employers.map((e) => <EmployerRow key={e.id + e.verification_status} e={e} onChange={reload} />)
        ))}

      {tab === "apps" &&
        (apps.length === 0 ? (
          <Text style={{ color: colors.muted }}>{t("No applications yet.")}</Text>
        ) : (
          apps.map((a) => <AppRow key={a.id + a.updated_at} a={a} onChange={reload} />)
        ))}

      {tab === "vacancies" && (
        <>
          <Card style={{ marginBottom: 16 }}>
            <Text style={{ fontWeight: "700", marginBottom: 10 }}>{t("Add vacancy")}</Text>
            <Field placeholder={t("Title")} value={form.title} onChangeText={set("title")} />
            <Field placeholder={t("Company")} value={form.company_name} onChangeText={set("company_name")} />

            <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 6 }}>{t("Type")}</Text>
            <Wrap>
              {["internship", "part-time", "full-time"].map((k) => (
                <View key={k} style={{ marginBottom: 8 }}>
                  <Chip label={t(k)} active={form.type === k} onPress={() => set("type")(k)} />
                </View>
              ))}
            </Wrap>

            <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 6 }}>{t("Category")}</Text>
            <Wrap>
              {CATEGORIES.map((c) => (
                <View key={c} style={{ marginBottom: 8 }}>
                  <Chip label={t(c)} active={form.category === c} onPress={() => set("category")(c)} />
                </View>
              ))}
            </Wrap>

            <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 6 }}>{t("Experience needed")}</Text>
            <Wrap>
              {EXPERIENCE_LEVELS.map((l) => (
                <View key={l.key} style={{ marginBottom: 8 }}>
                  <Chip
                    label={t(l.label)}
                    active={form.experience_level === l.key}
                    onPress={() => set("experience_level")(l.key)}
                  />
                </View>
              ))}
            </Wrap>

            <Field placeholder={t("City")} value={form.city} onChangeText={set("city")} />
            <Field
              placeholder={t("Required experience (text shown to students)")}
              value={form.required_experience}
              onChangeText={set("required_experience")}
            />
            <Field placeholder={t("Main tasks")} multiline value={form.tasks} onChangeText={set("tasks")} />
            <Field placeholder={t("Pay (e.g. 150 000 KZT)")} value={form.pay} onChangeText={set("pay")} />
            <Field placeholder={t("Duration (internships)")} value={form.duration} onChangeText={set("duration")} />
            <Field placeholder={t("Hours per week (e.g. 20 hours)")} value={form.hours_per_week} onChangeText={set("hours_per_week")} />
            <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 6 }}>{t("Why it is beginner-friendly")}</Text>
            <Wrap>
              {BEGINNER_REASONS.map((r) => (
                <View key={r.key} style={{ marginBottom: 8 }}>
                  <Chip
                    label={t(r.label)}
                    active={form.beginner_reasons.includes(r.key)}
                    onPress={() =>
                      set("beginner_reasons")(
                        form.beginner_reasons.includes(r.key)
                          ? form.beginner_reasons.filter((x: string) => x !== r.key)
                          : [...form.beginner_reasons, r.key]
                      )
                    }
                  />
                </View>
              ))}
            </Wrap>
            <Field
              placeholder={t("Useful skills, comma separated")}
              value={form.skills_wanted}
              onChangeText={set("skills_wanted")}
            />
            <Field
              placeholder={t("Contact / original link")}
              autoCapitalize="none"
              value={form.contact_link}
              onChangeText={set("contact_link")}
            />

            <Wrap>
              <View style={{ marginBottom: 8 }}>
                <Chip label={t("Remote")} active={form.is_remote} onPress={() => set("is_remote")(!form.is_remote)} />
              </View>
              <View style={{ marginBottom: 8 }}>
                <Chip label={t("Paid")} active={form.is_paid} onPress={() => set("is_paid")(!form.is_paid)} />
              </View>
              <View style={{ marginBottom: 8 }}>
                <Chip
                  label={t("Employer confirmed")}
                  active={form.employer_confirmed}
                  onPress={() => set("employer_confirmed")(!form.employer_confirmed)}
                />
              </View>
            </Wrap>
            <Button title={t("Add vacancy")} onPress={addVacancy} loading={busy} />
          </Card>

          {vacancies.map((v) => (
            <View key={v.id} style={{ marginBottom: 8 }}>
              <Card style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={{ fontWeight: "600" }}>{v.title}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>
                    {v.company_name} · {v.is_active ? t("active") : t("hidden")}
                  </Text>
                </View>
                <Chip label={v.is_active ? t("Hide") : t("Show")} onPress={() => toggle(v)} />
              </Card>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}
