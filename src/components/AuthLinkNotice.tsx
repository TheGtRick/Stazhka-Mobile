import { useEffect, useState } from "react";
import { Platform, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Banner } from "@/components/ui";
import { colors } from "@/lib/theme";
import { useT } from "@/lib/i18n";

// After a click on the link in a confirmation email, Supabase sends the person back here with
// the result in the address (#error=... or #access_token=...&type=signup). We do not sign in from
// the link, so we only tell the person what happened and clean the address.
type Notice = "confirmed" | "expired" | "error" | null;

function readHash(): Notice {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  if (hash.get("error") || hash.get("error_code")) {
    return hash.get("error_code") === "otp_expired" ? "expired" : "error";
  }
  if (hash.get("access_token") && ["signup", "email", "invite"].includes(hash.get("type") ?? "")) return "confirmed";
  return null;
}

// Read once, as soon as the bundle loads, before the router can change the address.
const initial = readHash();

export default function AuthLinkNotice() {
  const { t } = useT();
  const router = useRouter();
  const [notice, setNotice] = useState<Notice>(initial);

  useEffect(() => {
    if (initial && typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, []);

  if (!notice) return null;
  const content = {
    confirmed: { tone: "good" as const, title: t("Your email is confirmed"), text: t("You can log in now.") },
    expired: {
      tone: "warn" as const,
      title: t("This link has already been used or has expired"),
      text: t("If you already confirmed your email, just log in. If not, sign up again and we will send a new link."),
    },
    error: {
      tone: "bad" as const,
      title: t("Could not confirm your email"),
      text: t("Please try the link again or sign up again to get a new one."),
    },
  }[notice];

  return (
    <View style={{ padding: 12, paddingBottom: 0 }}>
      <Banner tone={content.tone} title={content.title}>
        <Text style={{ color: colors.text, fontSize: 13, lineHeight: 19 }}>{content.text}</Text>
        <View style={{ flexDirection: "row", gap: 16, marginTop: 8 }}>
          <Text
            style={{ color: colors.brand, fontWeight: "700" }}
            onPress={() => {
              setNotice(null);
              router.push("/login");
            }}
          >
            {t("Log in")}
          </Text>
          <Text style={{ color: colors.muted }} onPress={() => setNotice(null)}>
            {t("Close")}
          </Text>
        </View>
      </Banner>
    </View>
  );
}
