import { useEffect, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Button } from "@/components/ui";
import { colors } from "@/lib/theme";
import { useT } from "@/lib/i18n";

// After a click on the link in a confirmation email, Supabase sends the person back here with
// the result in the address (#error=... or #access_token=...&type=signup). We do not sign in from
// the link, so we only tell the person what happened, in a small centred window.
type Notice = "confirmed" | "expired" | "error" | null;

function readAndClearHash(): Notice {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  let result: Notice = null;
  if (hash.get("error") || hash.get("error_code")) {
    result = hash.get("error_code") === "otp_expired" ? "expired" : "error";
  } else if (hash.get("access_token") && ["signup", "email", "invite"].includes(hash.get("type") ?? "")) {
    result = "confirmed";
  }
  // Remove the tokens from the address bar right away.
  if (result) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  return result;
}

// Read once, as soon as the bundle loads, before the router can change the address.
const initial = readAndClearHash();

const LOOK = {
  confirmed: { icon: "checkmark" as const, ring: colors.greenBg, fg: colors.green },
  expired: { icon: "time-outline" as const, ring: colors.amberBg, fg: colors.amber },
  error: { icon: "alert" as const, ring: colors.redBg, fg: colors.red },
};

export default function AuthLinkNotice() {
  const { t } = useT();
  const router = useRouter();
  const [notice, setNotice] = useState<Notice>(initial);

  // The router puts the first address back once after it starts, so clean it again a bit later.
  useEffect(() => {
    if (!initial || typeof window === "undefined") return;
    const clean = () => {
      if (window.location.hash) window.history.replaceState(null, "", window.location.pathname + window.location.search);
    };
    const timers = [100, 600, 1500].map((ms) => setTimeout(clean, ms));
    return () => timers.forEach(clearTimeout);
  }, []);

  if (!notice) return null;

  const text = {
    confirmed: {
      title: t("Your email is confirmed"),
      body: t("Welcome to Stazhka! Log in to find internships and first jobs."),
    },
    expired: {
      title: t("This link has already been used or has expired"),
      body: t("If you already confirmed your email, just log in. If not, sign up again and we will send a new link."),
    },
    error: {
      title: t("Could not confirm your email"),
      body: t("Please try the link again or sign up again to get a new one."),
    },
  }[notice];
  const look = LOOK[notice];
  const close = () => setNotice(null);

  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 50,
        backgroundColor: "rgba(31,36,48,0.45)",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <Pressable style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} onPress={close} />
      <View
        style={{
          width: "100%",
          maxWidth: 380,
          backgroundColor: "#fff",
          borderRadius: 24,
          overflow: "hidden",
          shadowColor: "#3B2A1A",
          shadowOpacity: 0.2,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: 10 },
          elevation: 8,
        }}
      >
        <Pressable onPress={close} hitSlop={10} style={{ position: "absolute", top: 16, right: 16 }}>
          <Ionicons name="close" size={22} color={colors.muted} />
        </Pressable>
        <View style={{ alignItems: "center", paddingHorizontal: 24, paddingTop: 28, paddingBottom: 24 }}>
          <View
            style={{
              width: 76,
              height: 76,
              borderRadius: 38,
              backgroundColor: look.ring,
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
            }}
          >
            <View
              style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                backgroundColor: look.fg,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name={look.icon} size={30} color="#fff" />
            </View>
          </View>
          <Text style={{ fontSize: 20, fontWeight: "800", color: colors.text, textAlign: "center" }}>{text.title}</Text>
          <Text style={{ fontSize: 14, lineHeight: 21, color: colors.muted, textAlign: "center", marginTop: 8 }}>
            {text.body}
          </Text>
          <View style={{ alignSelf: "stretch", marginTop: 22, gap: 10 }}>
            <Button
              title={t("Log in")}
              onPress={() => {
                close();
                router.push("/login");
              }}
            />
            <Button title={notice === "confirmed" ? t("Browse vacancies") : t("Close")} variant="secondary" onPress={close} />
          </View>
        </View>
      </View>
    </View>
  );
}
