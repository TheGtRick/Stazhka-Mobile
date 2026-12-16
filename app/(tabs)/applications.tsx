import { useCallback, useState } from "react";
import { FlatList, RefreshControl, Text, View } from "react-native";
import { Alert } from "@/lib/alert";
import { useFocusEffect, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import type { Application } from "@/lib/types";
import { colors, statusStyle } from "@/lib/theme";
import { Badge, Banner, Button, Card } from "@/components/ui";
import { RejectionNote, StatusSteps } from "@/components/extra";
import { currentLocale, useT } from "@/lib/i18n";

export default function Applications() {
  const router = useRouter();
  const { session } = useAuth();
  const { t } = useT();
  const [apps, setApps] = useState<Application[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!session) return;
    setRefreshing(true);
    const { data } = await supabase
      .from("applications")
      .select("*, vacancies(title, company_name, expected_response_days)")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: false });
    setApps((data ?? []) as Application[]);
    setRefreshing(false);
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function nudge(id: string) {
    const { error } = await supabase.rpc("nudge_application", { aid: id });
    if (error) {
      Alert.alert(t("Could not send reminder"), error.message);
      return;
    }
    Alert.alert(t("Reminder sent"), t("We added a polite message to your chat with the employer."));
    load();
  }

  if (!session) {
    return (
      <View style={{ padding: 24, gap: 12 }}>
        <Text style={{ color: colors.muted }}>{t("Log in to apply and track your applications.")}</Text>
        <Button title={t("Log in")} onPress={() => router.push("/login")} />
      </View>
    );
  }

  return (
    <FlatList
      data={apps}
      keyExtractor={(a) => a.id}
      contentContainerStyle={{ padding: 16 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
      ListEmptyComponent={
        !refreshing ? (
          <Text style={{ color: colors.muted }}>
            {t("Nothing yet. Open a vacancy on the Jobs tab and tap Apply.")}
          </Text>
        ) : null
      }
      renderItem={({ item: a }) => {
        const s = statusStyle[a.status] ?? statusStyle.sent;
        const answered = a.status === "replied" || a.status === "rejected";
        const promised = a.vacancies?.expected_response_days;
        const daysSince = Math.floor((Date.now() - new Date(a.created_at).getTime()) / 86400000);
        const overdue = !answered && promised ? daysSince >= promised : false;
        const expectedBy = promised ? new Date(new Date(a.created_at).getTime() + promised * 86400000) : null;
        const recentlyNudged = a.nudged_at ? Date.now() - new Date(a.nudged_at).getTime() < 3 * 86400000 : false;
        return (
          <View style={{ marginBottom: 12 }}>
            <Card>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{ fontSize: 16, fontWeight: "700", color: colors.text }}
                    onPress={() => router.push(`/vacancy/${a.vacancy_id}`)}
                  >
                    {a.vacancies?.title}
                  </Text>
                  <Text style={{ color: colors.muted }}>{a.vacancies?.company_name}</Text>
                </View>
                <Badge label={t(s.label)} bg={s.bg} fg={s.fg} />
              </View>

              <StatusSteps
                status={a.status}
                dates={{ sent: a.created_at, viewed: a.viewed_at, replied: a.replied_at, rejected: a.rejected_at }}
              />

              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 12 }}>
                {t("Applied {date}", { date: new Date(a.created_at).toLocaleDateString(currentLocale()) })}
                {a.resume_name ? ` · ${a.resume_name}` : ""}
              </Text>
              {a.status === "rejected" ? <RejectionNote reason={a.rejection_reason} date={a.rejected_at} /> : null}
              {!answered && expectedBy && !overdue ? (
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>
                  {t("Reply promised by {date}", {
                    date: expectedBy.toLocaleDateString(currentLocale(), { day: "numeric", month: "short" }),
                  })}
                </Text>
              ) : null}
              {overdue ? (
                <View style={{ marginTop: 10 }}>
                  <Banner tone="warn" title={t("The promised reply time has passed")}>
                    {t("The employer promised a reply within {n} days. It is now day {d}.", { n: promised, d: daysSince })}
                  </Banner>
                  <View style={{ marginTop: 8 }}>
                    {recentlyNudged ? (
                      <Text style={{ color: colors.muted, fontSize: 12 }}>
                        {t("Reminder sent {date}. You can send another in a few days.", {
                          date: new Date(a.nudged_at!).toLocaleDateString(currentLocale(), { day: "numeric", month: "short" }),
                        })}
                      </Text>
                    ) : (
                      <Button title={t("Send a friendly reminder")} variant="secondary" onPress={() => nudge(a.id)} />
                    )}
                  </View>
                </View>
              ) : null}
              {a.note ? (
                <View style={{ backgroundColor: colors.soft, borderRadius: 8, padding: 8, marginTop: 8 }}>
                  <Text style={{ color: colors.text }}>{a.note}</Text>
                </View>
              ) : null}
              <View style={{ marginTop: 12 }}>
                <Button title={t("Open chat")} variant="secondary" onPress={() => router.push(`/chat/${a.id}`)} />
              </View>
            </Card>
          </View>
        );
      }}
    />
  );
}
