import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text } from "react-native";
import { Alert } from "@/lib/alert";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import { Button, Field } from "@/components/ui";
import { LangSwitcher, useT } from "@/lib/i18n";
import { View } from "react-native";

export default function Login() {
  const router = useRouter();
  const { t } = useT();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  // Errors are shown on the page: browser dialogs can be blocked (for example in in-app browsers).
  const [error, setError] = useState("");

  function done() {
    // On the web the login page can be opened directly, with no page to go back to.
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  async function submit() {
    setError("");
    if (!email || password.length < 6 || (mode === "signup" && !fullName)) {
      setError(t("Fill all fields. Password needs at least 6 characters."));
      return;
    }
    setBusy(true);
    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: fullName } },
      });
      setBusy(false);
      if (error) setError(t("Sign up failed") + ": " + error.message);
      else if (!data.session) {
        Alert.alert(t("Confirm your email"), t("Open the link we sent, then log in."));
        setError(t("Open the link we sent, then log in."));
      } else done();
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      setBusy(false);
      if (error) setError(t("Login failed") + ": " + error.message);
      else done();
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: "flex-end", marginBottom: 12 }}>
          <LangSwitcher />
        </View>
        <Text style={{ fontSize: 24, fontWeight: "800", color: colors.text, marginBottom: 16 }}>
          {mode === "login" ? t("Welcome back") : t("Create your account")}
        </Text>
        {mode === "signup" && <Field label={t("Full name")} value={fullName} onChangeText={setFullName} />}
        <Field
          label={t("Email")}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <Field label={t("Password")} secureTextEntry value={password} onChangeText={setPassword} />
        {!!error && (
          <Text style={{ color: colors.red, marginBottom: 12 }}>{error}</Text>
        )}
        <Button title={mode === "login" ? t("Log in") : t("Sign up")} onPress={submit} loading={busy} />
        <Text
          style={{ color: colors.brand, textAlign: "center", marginTop: 16 }}
          onPress={() => setMode(mode === "login" ? "signup" : "login")}
        >
          {mode === "login" ? t("No account? Sign up") : t("Have an account? Log in")}
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
