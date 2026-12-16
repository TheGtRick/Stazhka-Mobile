import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Alert } from "@/lib/alert";
import { Ionicons } from "@expo/vector-icons";
import { Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import type { Message } from "@/lib/types";
import { colors, statusStyle } from "@/lib/theme";
import { Badge } from "@/components/ui";
import { formatDate, translateMessage, useT } from "@/lib/i18n";
import Translatable from "@/components/Translatable";

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const { t, lang } = useT();
  const [messages, setMessages] = useState<Message[]>([]);
  const [info, setInfo] = useState<any>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);

  useEffect(() => {
    supabase
      .from("applications")
      .select("id,status,vacancies(title,company_name)")
      .eq("id", id)
      .single()
      .then(({ data }) => setInfo(data));
  }, [id]);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("messages")
      .select("*")
      .eq("application_id", id)
      .order("created_at", { ascending: true });
    const next = (data ?? []) as Message[];
    setMessages((prev) =>
      prev.length === next.length && prev[prev.length - 1]?.id === next[next.length - 1]?.id ? prev : next
    );
  }, [id]);

  // Checks for new messages every 4 seconds while this screen is open.
  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(load, 4000);
      return () => clearInterval(timer);
    }, [load])
  );

  async function send() {
    const body = text.trim();
    if (!body || !session) return;
    setSending(true);
    const { error } = await supabase
      .from("messages")
      .insert({ application_id: id, sender_id: session.user.id, body });
    setSending(false);
    if (error) {
      Alert.alert(t("Could not send"), error.message);
      return;
    }
    setText("");
    load();
  }

  const status = info?.status as string | undefined;
  const s = status ? statusStyle[status] : null;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >
      <Stack.Screen options={{ title: info?.vacancies?.company_name ?? t("Chat") }} />

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          padding: 12,
          backgroundColor: "#fff",
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <Text style={{ flex: 1, color: colors.text, fontWeight: "600" }} numberOfLines={1}>
          {info?.vacancies?.title ?? ""}
        </Text>
        {s ? <Badge label={t(s.label)} bg={s.bg} fg={s.fg} /> : null}
      </View>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 16, flexGrow: 1 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={
          <Text style={{ color: colors.muted, textAlign: "center", marginTop: 40 }}>
            {t("No messages yet. Say hello and introduce yourself.")}
          </Text>
        }
        renderItem={({ item: m }) => {
          const mine = m.sender_id === session?.user.id;
          return (
            <View style={{ alignItems: mine ? "flex-end" : "flex-start", marginBottom: 10 }}>
              {!mine ? (
                <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>{t("Employer")}</Text>
              ) : null}
              <View
                style={{
                  maxWidth: "80%",
                  backgroundColor: mine ? colors.brand : "#fff",
                  borderWidth: mine ? 0 : 1,
                  borderColor: colors.border,
                  borderRadius: 14,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                }}
              >
                {mine || translateMessage(lang, m.body) !== m.body ? (
                  <Text style={{ color: mine ? "#fff" : colors.text, fontSize: 15 }}>{translateMessage(lang, m.body)}</Text>
                ) : (
                  <Translatable text={m.body} style={{ color: colors.text, fontSize: 15 }} />
                )}
              </View>
              <Text style={{ color: colors.muted, fontSize: 10, marginTop: 2 }}>
                {formatDate(m.created_at, { time: true })}
              </Text>
            </View>
          );
        }}
      />

      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          gap: 8,
          padding: 10,
          backgroundColor: "#fff",
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
      >
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t("Write a message…")}
          placeholderTextColor="#A89F92"
          multiline
          style={{
            flex: 1,
            maxHeight: 110,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 18,
            paddingHorizontal: 14,
            paddingVertical: 8,
            fontSize: 15,
            color: colors.text,
          }}
        />
        <Pressable
          onPress={send}
          disabled={sending || !text.trim()}
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: colors.brand,
            alignItems: "center",
            justifyContent: "center",
            opacity: sending || !text.trim() ? 0.5 : 1,
          }}
        >
          <Ionicons name="send" size={18} color="#fff" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
