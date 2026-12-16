import React, { useEffect, useState } from "react";
import { ActivityIndicator, Text, TextStyle, View } from "react-native";
import { colors } from "@/lib/theme";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { translateText } from "@/lib/ai";

// Text written by a person (vacancy, chat message) with a small "Translate" link under it.
// The AI translates it into the app language; "Show original" switches back.
export default function Translatable({
  text,
  style,
  linkColor = colors.brand,
}: {
  text: string;
  style?: TextStyle | TextStyle[];
  linkColor?: string;
}) {
  const { session } = useAuth();
  const { t, lang } = useT();
  const [shown, setShown] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // A new language or a new text starts from the original again.
  useEffect(() => {
    setShown(null);
    setError("");
  }, [lang, text]);

  async function translate() {
    setBusy(true);
    setError("");
    try {
      setShown(await translateText(text, lang));
    } catch (e: any) {
      setError(e.message ?? String(e));
    }
    setBusy(false);
  }

  return (
    <View>
      <Text style={style}>{shown ?? text}</Text>
      {session && text.trim().length > 1 ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
          {busy ? (
            <ActivityIndicator size="small" color={linkColor} />
          ) : (
            <Text
              style={{ color: linkColor, fontSize: 12, fontWeight: "600" }}
              onPress={() => (shown ? setShown(null) : translate())}
            >
              {shown ? t("Show original") : t("Translate")}
            </Text>
          )}
          {shown ? <Text style={{ color: colors.muted, fontSize: 11 }}>{t("Translated by AI")}</Text> : null}
        </View>
      ) : null}
      {error && !busy ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 2 }}>
          <Text style={{ color: colors.muted, fontSize: 11 }}>{error}</Text>
          <Text style={{ color: linkColor, fontSize: 11, fontWeight: "600" }} onPress={translate}>
            {t("Try again")}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
