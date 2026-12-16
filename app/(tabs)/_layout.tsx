import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { View } from "react-native";
import { LangSwitcher, useT } from "@/lib/i18n";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function TabsLayout() {
  const { profile } = useAuth();
  const { t } = useT();
  // The bar needs room for icon + label, plus the phone's bottom safe area (home indicator / gesture bar).
  const bottom = useSafeAreaInsets().bottom;
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: "#A0968A",
        tabBarStyle: { borderTopColor: colors.border, height: 70 + bottom, paddingBottom: 10 + bottom, paddingTop: 6 },
        tabBarLabelStyle: { fontSize: 11, lineHeight: 15, minHeight: 15, flexShrink: 0, fontWeight: "600" },
        headerStyle: { backgroundColor: colors.brandDark },
        headerTintColor: "#fff",
        headerTitleStyle: { fontWeight: "800" },
        headerRight: () => (
          <View style={{ marginRight: 12 }}>
            <LangSwitcher dark />
          </View>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("Jobs"),
          headerTitle: "Stazhka",
          tabBarIcon: ({ color, size }) => <Ionicons name="briefcase-outline" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="applications"
        options={{
          title: t("Applications"),
          tabBarIcon: ({ color, size }) => <Ionicons name="checkmark-done-outline" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="ai-cv"
        options={{
          title: t("AI coach"),
          headerTitle: t("AI CV coach"),
          tabBarIcon: ({ color, size }) => <Ionicons name="sparkles-outline" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("Profile"),
          tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="admin"
        options={{
          title: t("Admin"),
          href: profile?.is_admin ? undefined : null,
          tabBarIcon: ({ color, size }) => <Ionicons name="construct-outline" color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
