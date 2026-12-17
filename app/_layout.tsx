import { Platform, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "@/lib/auth";
import { LangProvider, useT } from "@/lib/i18n";
import { colors } from "@/lib/theme";
import AuthLinkNotice from "@/components/AuthLinkNotice";
import { inject } from "@vercel/analytics";

// Vercel Web Analytics for the web version (visits and pages, route changes included).
// Turn it on in Vercel -> Project -> Analytics. The Android app is not counted.
if (Platform.OS === "web" && typeof window !== "undefined") {
  inject({ mode: process.env.NODE_ENV === "production" ? "production" : "development" });
}

export default function RootLayout() {
  return (
    <LangProvider>
      <Root />
    </LangProvider>
  );
}

function Root() {
  const { t } = useT();
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <Shell>
      <AuthLinkNotice />
      <Stack
        screenOptions={{
          headerTintColor: "#fff",
          headerStyle: { backgroundColor: colors.brandDark },
          headerTitleStyle: { fontWeight: "700" },
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="vacancy/[id]" options={{ title: t("Vacancy") }} />
        <Stack.Screen name="chat/[id]" options={{ title: t("Chat") }} />
        <Stack.Screen name="cv-builder" options={{ title: t("CV builder") }} />
        <Stack.Screen name="edit-profile" options={{ title: t("Edit profile") }} />
        <Stack.Screen name="login" options={{ title: t("Log in"), presentation: "modal" }} />
      </Stack>
      </Shell>
    </AuthProvider>
  );
}

// On a computer the app is shown as a phone-sized column in the middle of the page.
function Shell({ children }: { children: React.ReactNode }) {
  if (Platform.OS !== "web") return <>{children}</>;
  return (
    <View style={{ flex: 1, alignItems: "center", backgroundColor: "#EFE9E0" }}>
      <View style={{ flex: 1, width: "100%", maxWidth: 520, backgroundColor: colors.bg }}>{children}</View>
    </View>
  );
}
