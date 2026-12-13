import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { Alert } from "@/lib/alert";
import { Ionicons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import type { CvData, Profile } from "@/lib/types";
import { CV_TEMPLATES, renderCvHtml } from "@/lib/cvTemplates";
import { polishText } from "@/lib/ai";
import { uploadPdfFromUri } from "@/lib/resume";
import { Banner, Button, Card, Field } from "@/components/ui";

const emptyEdu = { school: "", degree: "", years: "", details: "" };
const emptyExp = { role: "", org: "", years: "", details: "" };
const emptyProj = { name: "", link: "", details: "" };
const emptyLang = { name: "", level: "" };

// A text field with an "Improve with AI" helper under it
function PolishField({
  label,
  section,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  section: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [suggestion, setSuggestion] = useState("");

  async function improve() {
    setBusy(true);
    try {
      const r = await polishText(value, section);
      setSuggestion(r.reply);
    } catch (e: any) {
      Alert.alert("AI could not help", e.message ?? String(e));
    }
    setBusy(false);
  }

  return (
    <View>
      <Field label={label} placeholder={placeholder} multiline value={value} onChangeText={onChange} />
      <View style={{ marginTop: -6, marginBottom: 12 }}>
        {busy ? (
          <ActivityIndicator size="small" color={colors.brand} style={{ alignSelf: "flex-start" }} />
        ) : value.trim().length > 15 ? (
          <Text style={{ color: colors.brand, fontWeight: "600", fontSize: 13 }} onPress={improve}>
            ✨ Improve with AI
          </Text>
        ) : null}
        {suggestion ? (
          <View style={{ backgroundColor: colors.brandLight, borderRadius: 12, padding: 12, marginTop: 8 }}>
            <Text style={{ fontSize: 11, color: colors.brandDark, fontWeight: "700", marginBottom: 4 }}>AI SUGGESTION</Text>
            <Text style={{ color: colors.text, lineHeight: 20 }}>{suggestion}</Text>
            <View style={{ flexDirection: "row", gap: 16, marginTop: 8 }}>
              <Text
                style={{ color: colors.brand, fontWeight: "700" }}
                onPress={() => {
                  onChange(suggestion);
                  setSuggestion("");
                }}
              >
                Use this
              </Text>
              <Text style={{ color: colors.muted, fontWeight: "600" }} onPress={() => setSuggestion("")}>
                Dismiss
              </Text>
            </View>
            <Text style={{ fontSize: 11, color: colors.muted, marginTop: 6 }}>
              Check that every fact is true before you use it.
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Block({ title, children, onAdd, addLabel }: { title: string; children: React.ReactNode; onAdd?: () => void; addLabel?: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 10 }}>
          <Text style={{ fontWeight: "800", fontSize: 16, color: colors.text }}>{title}</Text>
          {onAdd ? (
            <Text style={{ color: colors.brand, fontWeight: "700" }} onPress={onAdd}>
              + {addLabel ?? "Add"}
            </Text>
          ) : null}
        </View>
        {children}
      </Card>
    </View>
  );
}

function Remove({ onPress }: { onPress: () => void }) {
  return (
    <Text style={{ color: colors.red, fontWeight: "600", marginBottom: 8 }} onPress={onPress}>
      Remove
    </Text>
  );
}

const divider = <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 10 }} />;

export default function CvBuilder() {
  const router = useRouter();
  const { session, profile, setProfile } = useAuth();
  const [cv, setCv] = useState<CvData>({});
  const [template, setTemplate] = useState("classic");
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [busy, setBusy] = useState<"" | "save" | "resume" | "share">("");

  useEffect(() => {
    if (!profile) return;
    setCv(profile.cv_data ?? {});
    setTemplate(profile.cv_template ?? "classic");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  const html = useMemo(() => renderCvHtml(profile ?? {}, cv, template), [profile, cv, template]);

  if (!session || !profile) {
    return (
      <View style={{ padding: 24, gap: 12 }}>
        <Text style={{ color: colors.muted }}>Log in to build your CV.</Text>
        <Button title="Log in / Sign up" onPress={() => router.push("/login")} />
      </View>
    );
  }

  const edu = cv.education ?? [];
  const exp = cv.experience ?? [];
  const proj = cv.projects ?? [];
  const langs = cv.languages ?? [];
  const patch = (p: Partial<CvData>) => setCv({ ...cv, ...p });
  const upd = <T,>(list: T[], i: number, p: Partial<T>) => list.map((x, j) => (j === i ? { ...x, ...p } : x));
  const del = <T,>(list: T[], i: number) => list.filter((_, j) => j !== i);

  async function saveDraft(silent = false) {
    setBusy("save");
    const { data, error } = await supabase
      .from("profiles")
      .update({ cv_data: cv, cv_template: template })
      .eq("id", session!.user.id)
      .select()
      .single();
    setBusy("");
    if (error) {
      Alert.alert("Could not save", error.message);
      return false;
    }
    setProfile(data as Profile);
    if (!silent) Alert.alert("Saved", "Your CV details are saved.");
    return true;
  }

  async function makePdf(): Promise<string> {
    if (Platform.OS === "web") {
      throw new Error("On the website version, use “Share or save PDF” and choose Save as PDF. To use the CV as your resume, open Stazhka on your phone or upload the saved PDF in Profile.");
    }
    let Print: any;
    try {
      Print = require("expo-print");
    } catch {
      throw new Error("expo-print is not installed. Run: npx expo install expo-print expo-sharing react-native-webview");
    }
    const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
    return uri;
  }

  async function useAsResume() {
    if (!profile?.full_name?.trim()) {
      Alert.alert("Name needed", "Add your name in Edit profile first.");
      return;
    }
    setBusy("resume");
    try {
      await saveDraft(true);
      const uri = await makePdf();
      const path = await uploadPdfFromUri(session!.user.id, uri);
      const name = `${(profile!.full_name ?? "CV").replace(/\s+/g, "_")}_CV.pdf`;
      const { data, error } = await supabase
        .from("profiles")
        .update({ resume_path: path, resume_name: name })
        .eq("id", session!.user.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      setProfile(data as Profile);
      Alert.alert("Done", "This CV is now your resume. It will be sent with your applications, and the AI coach can read it.");
    } catch (e: any) {
      Alert.alert("Could not create the PDF", e.message ?? String(e));
    }
    setBusy("");
  }

  async function share() {
    setBusy("share");
    try {
      if (Platform.OS === "web") {
        const Print = require("expo-print");
        await Print.printAsync({ html });
        setBusy("");
        return;
      }
      const uri = await makePdf();
      const Sharing = require("expo-sharing");
      await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "Share your CV" });
    } catch (e: any) {
      Alert.alert("Could not share", e.message ?? String(e));
    }
    setBusy("");
  }

  const missing: string[] = [];
  if (!profile.headline?.trim()) missing.push("headline");
  if (!profile.skills?.trim()) missing.push("skills");
  if (!(cv.summary || profile.about)) missing.push("summary");

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: "CV builder" }} />

      {/* Edit / Preview switch */}
      <View style={{ flexDirection: "row", margin: 16, marginBottom: 8, backgroundColor: "#EFE9E0", borderRadius: 12, padding: 3 }}>
        {(["edit", "preview"] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            style={{ flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: "center", backgroundColor: tab === t ? "#fff" : "transparent" }}
          >
            <Text style={{ fontWeight: "700", color: tab === t ? colors.brandDark : colors.muted }}>
              {t === "edit" ? "Edit" : "Preview"}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === "edit" ? (
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 8, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <Block title="Template">
            <View style={{ gap: 8 }}>
              {CV_TEMPLATES.map((t) => (
                <Pressable
                  key={t.key}
                  onPress={() => setTemplate(t.key)}
                  style={{
                    borderWidth: 2,
                    borderColor: template === t.key ? colors.brand : colors.border,
                    backgroundColor: template === t.key ? colors.brandLight : "#fff",
                    borderRadius: 12,
                    padding: 12,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <Ionicons name={template === t.key ? "radio-button-on" : "radio-button-off"} size={20} color={colors.brand} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: "700", color: colors.text }}>{t.name}</Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>{t.note}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </Block>

          {missing.length ? (
            <View style={{ marginBottom: 12 }}>
              <Banner tone="warn" title="Your CV is missing a few things">
                {`Add your ${missing.join(", ")}. Name, headline and skills come from your profile.`}
              </Banner>
              <Text style={{ color: colors.brand, fontWeight: "700", marginTop: 8 }} onPress={() => router.push("/edit-profile")}>
                Open Edit profile
              </Text>
            </View>
          ) : null}

          <Block title="Contact and summary">
            <Field label="Phone" placeholder="+7 700 000 00 00" keyboardType="phone-pad" value={cv.phone ?? ""} onChangeText={(v) => patch({ phone: v })} />
            <Field label="Links (LinkedIn, portfolio)" placeholder="linkedin.com/in/yourname" autoCapitalize="none" value={cv.links ?? ""} onChangeText={(v) => patch({ links: v })} />
            <PolishField
              label="Summary"
              section="CV summary"
              placeholder="Two or three sentences: who you are, what you study, what you want to learn."
              value={cv.summary ?? profile.about ?? ""}
              onChange={(v) => patch({ summary: v })}
            />
          </Block>

          <Block title="Education" onAdd={() => patch({ education: [...edu, { ...emptyEdu }] })}>
            {edu.length === 0 ? <Text style={{ color: colors.muted }}>Your university from the profile is used if you add nothing here.</Text> : null}
            {edu.map((e, i) => (
              <View key={i}>
                {i > 0 ? divider : null}
                <Field label="School or university" value={e.school} onChangeText={(v) => patch({ education: upd(edu, i, { school: v }) })} />
                <Field label="Degree or program" placeholder="BSc Information Systems" value={e.degree} onChangeText={(v) => patch({ education: upd(edu, i, { degree: v }) })} />
                <Field label="Years" placeholder="2022 - 2026" value={e.years} onChangeText={(v) => patch({ education: upd(edu, i, { years: v }) })} />
                <Field label="Details (one per line)" placeholder="GPA, relevant courses, awards" multiline value={e.details} onChangeText={(v) => patch({ education: upd(edu, i, { details: v }) })} />
                <Remove onPress={() => patch({ education: del(edu, i) })} />
              </View>
            ))}
          </Block>

          <Block title="Experience" onAdd={() => patch({ experience: [...exp, { ...emptyExp }] })}>
            {exp.length === 0 ? (
              <Text style={{ color: colors.muted }}>No job yet? Skip this and use Projects: coursework and volunteering count.</Text>
            ) : null}
            {exp.map((e, i) => (
              <View key={i}>
                {i > 0 ? divider : null}
                <Field label="Role" value={e.role} onChangeText={(v) => patch({ experience: upd(exp, i, { role: v }) })} />
                <Field label="Organization" value={e.org} onChangeText={(v) => patch({ experience: upd(exp, i, { org: v }) })} />
                <Field label="Years" placeholder="Jun 2025 - Aug 2025" value={e.years} onChangeText={(v) => patch({ experience: upd(exp, i, { years: v }) })} />
                <PolishField
                  label="What you did (one per line)"
                  section="work experience bullet points"
                  value={e.details}
                  onChange={(v) => patch({ experience: upd(exp, i, { details: v }) })}
                />
                <Remove onPress={() => patch({ experience: del(exp, i) })} />
              </View>
            ))}
          </Block>

          <Block title="Projects" onAdd={() => patch({ projects: [...proj, { ...emptyProj }] })}>
            {proj.length === 0 ? <Text style={{ color: colors.muted }}>Study, club or personal projects show what you can do.</Text> : null}
            {proj.map((e, i) => (
              <View key={i}>
                {i > 0 ? divider : null}
                <Field label="Project name" value={e.name} onChangeText={(v) => patch({ projects: upd(proj, i, { name: v }) })} />
                <Field label="Link (optional)" autoCapitalize="none" value={e.link} onChangeText={(v) => patch({ projects: upd(proj, i, { link: v }) })} />
                <PolishField
                  label="What you did and the result (one per line)"
                  section="project description"
                  value={e.details}
                  onChange={(v) => patch({ projects: upd(proj, i, { details: v }) })}
                />
                <Remove onPress={() => patch({ projects: del(proj, i) })} />
              </View>
            ))}
          </Block>

          <Block title="Languages" onAdd={() => patch({ languages: [...langs, { ...emptyLang }] })}>
            {langs.map((l, i) => (
              <View key={i} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
                <View style={{ flex: 1 }}>
                  <Field placeholder="English" value={l.name} onChangeText={(v) => patch({ languages: upd(langs, i, { name: v }) })} />
                </View>
                <View style={{ flex: 1 }}>
                  <Field placeholder="B2" value={l.level} onChangeText={(v) => patch({ languages: upd(langs, i, { level: v }) })} />
                </View>
                <Ionicons name="close-circle" size={24} color={colors.red} style={{ marginTop: 10 }} onPress={() => patch({ languages: del(langs, i) })} />
              </View>
            ))}
            {langs.length === 0 ? <Text style={{ color: colors.muted }}>Add the languages you speak and your level.</Text> : null}
          </Block>

          <View style={{ gap: 10 }}>
            <Button title="Save draft" variant="secondary" onPress={() => saveDraft()} loading={busy === "save"} />
            <Button title="See preview" onPress={() => setTab("preview")} />
          </View>
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>
          <View style={{ flex: 1, marginHorizontal: 16, borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: colors.border, backgroundColor: "#fff" }}>
            {Platform.OS === "web" ? (
              React.createElement("iframe", { srcDoc: html, style: { width: "100%", height: "100%", border: 0 } })
            ) : (
              (() => {
                const { WebView } = require("react-native-webview");
                return <WebView originWhitelist={["*"]} source={{ html }} scalesPageToFit style={{ flex: 1 }} />;
              })()
            )}
          </View>
          <View style={{ padding: 16, gap: 10 }}>
            <Button title="Use as my resume" onPress={useAsResume} loading={busy === "resume"} />
            <Button title="Share or save PDF" variant="secondary" onPress={share} loading={busy === "share"} />
            <Text style={{ color: colors.muted, fontSize: 12, textAlign: "center" }}>
              “Use as my resume” makes a PDF, saves it to your profile and lets the AI coach read it.
            </Text>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
