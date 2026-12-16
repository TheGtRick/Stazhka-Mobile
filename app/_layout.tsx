import { Platform, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { inject } from "@vercel/analytics";

// Vercel Web Analytics for the web version (visits and pages, route changes included).
// Turn it on in Vercel -> Project -> Analytics. The Android app is not counted.
if (Platform.OS === "web" && typeof window !== "undefined") {
  inject({ mode: process.env.NODE_ENV === "production" ? "production" : "development" });
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <Shell>
      <Stack
        screenOptions={{
          headerTintColor: "#fff",
          headerStyle: { backgroundColor: colors.brandDark },
          headerTitleStyle: { fontWeight: "700" },
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="vacancy/[id]" options={{ title: "Vacancy" }} />
        <Stack.Screen name="chat/[id]" options={{ title: "Chat" }} />
        <Stack.Screen name="cv-builder" options={{ title: "CV builder" }} />
        <Stack.Screen name="edit-profile" options={{ title: "Edit profile" }} />
        <Stack.Screen name="login" options={{ title: "Log in", presentation: "modal" }} />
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
