import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Alert } from "@/lib/alert";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import type { Profile, Vacancy } from "@/lib/types";
import { AiMessage, askCvCoach, clearCoachChat, loadCoachHistory } from "@/lib/ai";
import { openResume, pickAndUploadResume } from "@/lib/resume";
import { Banner, Button } from "@/components/ui";
import Markdown from "@/components/Markdown";

const STARTERS = [
  { label: "Check my CV", text: "Please review my CV. What is good, and what should I fix first?" },
  { label: "Rewrite my summary", text: "Rewrite the summary at the top of my CV so it is clear and honest. Give 2 options." },
  { label: "Add numbers to my results", text: "Where in my CV can I add real numbers? Show examples I can adapt." },
  { label: "Prepare for an interview", text: "Give me 5 likely interview questions for a first job based on my CV, and how to answer them." },
];

export default function AiCoach() {
  const router = useRouter();
  const params = useLocalSearchParams<{ vacancy?: string; title?: string; t?: string }>();
  const { session, profile, setProfile } = useAuth();
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [vacancy, setVacancy] = useState<{ id: string; title: string } | null>(null);
  const [picker, setPicker] = useState(false);
  const [vacancies, setVacancies] = useState<Vacancy[]>([]);
  const [uploading, setUploading] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const handledParam = useRef<string | null>(null);

  const userId = session?.user.id;

  useFocusEffect(
    useCallback(() => {
      if (userId) loadCoachHistory(userId).then(setMessages);
    }, [userId])
  );

  async function send(text: string, vac = vacancy) {
    const clean = text.trim();
    if (!clean || sending) return;
    setError("");
    setInput("");
    const temp: AiMessage = {
      id: "tmp-" + Date.now(),
      role: "user",
      content: clean,
      vacancy_id: vac?.id ?? null,
      created_at: new Date().toISOString(),
    };
    setMessages((m) => [...m, temp]);
    setSending(true);
    try {
      const res = await askCvCoach(clean, vac?.id);
      setMessages((m) => [
        ...m,
        { id: "ai-" + Date.now(), role: "assistant", content: res.reply, vacancy_id: vac?.id ?? null, created_at: new Date().toISOString() },
      ]);
    } catch (e: any) {
      setError(e.message ?? String(e));
      setMessages((m) => m.filter((x) => x.id !== temp.id));
      setInput(clean);
    }
    setSending(false);
  }

  // Opened from a vacancy page: "Check my CV for this role"
  useEffect(() => {
    const key = `${params.vacancy}:${params.t ?? ""}`;
    if (!userId || !params.vacancy || handledParam.current === key) return;
    handledParam.current = key;
    const vac = { id: params.vacancy, title: params.title ?? "this role" };
    setVacancy(vac);
    send("Check my CV for this role. What matches, what is missing, and what should I change before I apply?", vac);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, params.vacancy, params.t]);

  async function openPicker() {
    setPicker(true);
    if (!vacancies.length) {
      const { data } = await supabase
        .from("vacancies")
        .select("id,title,company_name")
        .eq("is_active", true)
        .order("created_at", { ascending: false });
      setVacancies((data ?? []) as Vacancy[]);
    }
  }

  async function uploadCv() {
    if (!userId) return;
    setUploading(true);
    try {
      const up = await pickAndUploadResume(userId);
      if (up) {
        const { data, error } = await supabase
          .from("profiles")
          .update({ resume_path: up.path, resume_name: up.name })
          .eq("id", userId)
          .select()
          .single();
        if (error) throw new Error(error.message);
        setProfile(data as Profile);
      }
    } catch (e: any) {
      Alert.alert("Upload failed", e.message ?? String(e));
    }
    setUploading(false);
  }

  function clearChat() {
    Alert.alert("Clear this chat?", "The conversation will be deleted. Your CV stays.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear",
        style: "destructive",
        onPress: async () => {
          try {
            await clearCoachChat();
            setMessages([]);
            setVacancy(null);
          } catch (e: any) {
            Alert.alert("Error", e.message ?? String(e));
          }
        },
      },
    ]);
  }

  if (!session) {
    return (
      <View style={{ padding: 24, gap: 12 }}>
        <Ionicons name="sparkles" size={32} color={colors.brand} />
        <Text style={{ fontSize: 20, fontWeight: "800", color: colors.text }}>AI CV coach</Text>
        <Text style={{ color: colors.muted }}>Log in to chat with the CV coach. It reads your uploaded CV and gives practical advice.</Text>
        <Button title="Log in / Sign up" onPress={() => router.push("/login")} />
      </View>
    );
  }

  const hasCv = !!profile?.resume_path;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
    >
      {/* CV status bar */}
      <View style={{ backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: colors.border, padding: 12, gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Ionicons name={hasCv ? "document-text" : "alert-circle-outline"} size={22} color={hasCv ? colors.brand : colors.amber} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: "600" }} numberOfLines={1}>
              {hasCv ? `CV: ${profile?.resume_name ?? "resume.pdf"}` : "No CV uploaded yet"}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {hasCv ? "The coach reads this PDF." : "Upload a PDF or build one so the coach can read it."}
            </Text>
          </View>
          {hasCv ? (
            <Text style={{ color: colors.brand, fontWeight: "600" }} onPress={() => openResume(profile!.resume_path!).catch((e) => Alert.alert("Error", e.message))}>
              View
            </Text>
          ) : null}
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pressable onPress={uploadCv} style={tool}>
            {uploading ? <ActivityIndicator size="small" color={colors.brand} /> : <Ionicons name="cloud-upload-outline" size={16} color={colors.brand} />}
            <Text style={toolText}>{hasCv ? "Replace PDF" : "Upload PDF"}</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/cv-builder")} style={tool}>
            <Ionicons name="construct-outline" size={16} color={colors.brand} />
            <Text style={toolText}>Build a CV</Text>
          </Pressable>
          <Pressable onPress={openPicker} style={tool}>
            <Ionicons name="briefcase-outline" size={16} color={colors.brand} />
            <Text style={toolText}>For a role</Text>
          </Pressable>
          {messages.length ? (
            <Pressable onPress={clearChat} style={[tool, { marginLeft: "auto" }]}>
              <Ionicons name="trash-outline" size={16} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
        {vacancy ? (
          <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: colors.brandLight, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, gap: 6 }}>
            <Ionicons name="git-compare-outline" size={14} color={colors.brandDark} />
            <Text style={{ flex: 1, color: colors.brandDark, fontSize: 12 }} numberOfLines={1}>
              Comparing with: {vacancy.title}
            </Text>
            <Ionicons name="close" size={16} color={colors.brandDark} onPress={() => setVacancy(null)} />
          </View>
        ) : null}
      </View>

      <ScrollView
        ref={scroll}
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        keyboardShouldPersistTaps="handled"
      >
        {messages.length === 0 ? (
          <View>
            <View style={{ alignItems: "center", marginVertical: 12 }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.brandLight, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="sparkles" size={28} color={colors.brand} />
              </View>
              <Text style={{ fontSize: 20, fontWeight: "800", color: colors.text, marginTop: 10 }}>AI CV coach</Text>
              <Text style={{ color: colors.muted, textAlign: "center", marginTop: 4 }}>
                Ask anything about your CV. Pick a start below or write your own question.
              </Text>
            </View>
            <View style={{ gap: 8 }}>
              {STARTERS.map((s) => (
                <Pressable
                  key={s.label}
                  onPress={() => send(s.text)}
                  style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, flexDirection: "row", alignItems: "center", gap: 8 }}
                >
                  <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.brand} />
                  <Text style={{ color: colors.text, fontWeight: "600", flex: 1 }}>{s.label}</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.muted} />
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {messages.map((m) => (
          <View key={m.id} style={{ marginBottom: 12, alignItems: m.role === "user" ? "flex-end" : "flex-start" }}>
            {m.role === "assistant" ? (
              <Text style={{ fontSize: 11, color: colors.muted, marginBottom: 3, marginLeft: 4 }}>AI coach</Text>
            ) : null}
            <View
              style={{
                // fixed width for AI answers avoids an Android bug where long text overflows the bubble
                ...(m.role === "user" ? { maxWidth: "90%" } : { width: "94%" }),
                backgroundColor: m.role === "user" ? colors.brand : "#fff",
                borderWidth: m.role === "user" ? 0 : 1,
                borderColor: colors.border,
                borderRadius: 16,
                borderBottomRightRadius: m.role === "user" ? 4 : 16,
                borderBottomLeftRadius: m.role === "user" ? 16 : 4,
                paddingHorizontal: 13,
                paddingVertical: 10,
              }}
            >
              {m.role === "user" ? (
                <Text style={{ color: "#fff", lineHeight: 21 }}>{m.content}</Text>
              ) : (
                <Markdown text={m.content} />
              )}
            </View>
          </View>
        ))}

        {sending ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 }}>
            <ActivityIndicator size="small" color={colors.brand} />
            <Text style={{ color: colors.muted }}>Reading your CV…</Text>
          </View>
        ) : null}
        {error ? <Banner tone="bad" title="Could not get an answer">{error}</Banner> : null}
      </ScrollView>

      <View style={{ backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: colors.border, padding: 10 }}>
        <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask about your CV…"
            placeholderTextColor="#A89F92"
            multiline
            style={{
              flex: 1,
              maxHeight: 110,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 20,
              paddingHorizontal: 14,
              paddingTop: 10,
              paddingBottom: 10,
              color: colors.text,
              backgroundColor: colors.soft,
            }}
          />
          <Pressable
            onPress={() => send(input)}
            disabled={sending || !input.trim()}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: colors.brand,
              alignItems: "center",
              justifyContent: "center",
              opacity: sending || !input.trim() ? 0.45 : 1,
            }}
          >
            <Ionicons name="send" size={18} color="#fff" />
          </Pressable>
        </View>
        <Text style={{ color: colors.muted, fontSize: 11, textAlign: "center", marginTop: 6 }}>
          AI advice only. It can make mistakes and never ranks or rejects candidates.
        </Text>
      </View>

      <Modal visible={picker} animationType="slide" transparent onRequestClose={() => setPicker(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(31,36,48,0.4)", justifyContent: "flex-end" }}>
          <Pressable style={{ flex: 1 }} onPress={() => setPicker(false)} />
          <View style={{ backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "75%", padding: 16 }}>
            <Text style={{ fontSize: 18, fontWeight: "800", color: colors.text, marginBottom: 8 }}>Check my CV for a role</Text>
            <FlatList
              data={vacancies}
              keyExtractor={(v) => v.id}
              ListEmptyComponent={<ActivityIndicator color={colors.brand} />}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    const vac = { id: item.id, title: item.title };
                    setVacancy(vac);
                    setPicker(false);
                    send("Check my CV for this role. What matches, what is missing, and what should I change before I apply?", vac);
                  }}
                  style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}
                >
                  <Text style={{ color: colors.text, fontWeight: "600" }}>{item.title}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>{item.company_name}</Text>
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const tool = {
  flexDirection: "row" as const,
  alignItems: "center" as const,
  gap: 5,
  borderWidth: 1,
  borderColor: colors.border,
  borderRadius: 999,
  paddingHorizontal: 10,
  paddingVertical: 6,
  backgroundColor: "#fff",
};
const toolText = { color: colors.brandDark, fontSize: 12, fontWeight: "600" as const };