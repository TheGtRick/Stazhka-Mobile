import { useCallback, useEffect, useState } from "react";
import { Platform, Share, Text, View } from "react-native";
import { Alert } from "@/lib/alert";
import { supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { Badge, Button, Card, Chip, Field } from "@/components/ui";

// Companies that register on the employer site with one of these codes are verified right away.
// The check runs on the server (migration_v6_invites.sql), this screen only creates and lists codes.
export const EMPLOYER_SITE_URL = "https://stazhka-employer.vercel.app";

interface Invite {
  id: string;
  code: string;
  company_name: string | null;
  note: string | null;
  max_uses: number;
  used_count: number;
  expires_at: string;
  revoked: boolean;
  created_at: string;
}

export const inviteLink = (code: string) => `${EMPLOYER_SITE_URL}/login?invite=${encodeURIComponent(code)}`;

function inviteState(i: Invite): "active" | "used" | "expired" | "revoked" {
  if (i.revoked) return "revoked";
  if (i.used_count >= i.max_uses) return "used";
  if (new Date(i.expires_at).getTime() <= Date.now()) return "expired";
  return "active";
}

const STATE_LABEL = { active: "Active", used: "Used", expired: "Expired", revoked: "Revoked" };

function Wrap({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 4 }}>{children}</View>;
}

export default function AdminInvites() {
  const { t, lang } = useT();
  const [invites, setInvites] = useState<Invite[]>([]);
  const [company, setCompany] = useState("");
  const [note, setNote] = useState("");
  const [uses, setUses] = useState(1);
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const { data } = await supabase.from("company_invites").select("*").order("created_at", { ascending: false });
    setInvites((data ?? []) as Invite[]);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  function message(i: { code: string; company_name: string | null }) {
    return t("Hello! We invite {company} to post internships on Stazhka. Register with this link, your company will be verified right away: {link} (invitation code: {code})", {
      company: i.company_name || t("your company"),
      link: inviteLink(i.code),
      code: i.code,
    });
  }

  async function shareInvite(i: Invite) {
    const text = message(i);
    try {
      if (Platform.OS === "web") {
        await navigator.clipboard.writeText(text);
        Alert.alert(t("Copied"), t("The invitation text is in your clipboard. Paste it into an email or a messenger."));
      } else {
        await Share.share({ message: text });
      }
    } catch (e: any) {
      Alert.alert(t("Error"), e?.message ?? String(e));
    }
  }

  async function create() {
    setBusy(true);
    const { data, error } = await supabase.rpc("create_company_invite", {
      p_company_name: company.trim() || null,
      p_max_uses: uses,
      p_days_valid: days,
      p_note: note.trim() || null,
    });
    setBusy(false);
    if (error) {
      Alert.alert(t("Error"), error.message);
      return;
    }
    setCompany("");
    setNote("");
    setFresh((data as Invite).id);
    reload();
  }

  async function revoke(i: Invite) {
    const { error } = await supabase.from("company_invites").update({ revoked: true }).eq("id", i.id);
    if (error) Alert.alert(t("Error"), error.message);
    else reload();
  }

  const locale = lang === "kk" ? "kk-KZ" : lang === "ru" ? "ru-RU" : "en-GB";

  return (
    <>
      <Card style={{ marginBottom: 16 }}>
        <Text style={{ fontWeight: "700", marginBottom: 4 }}>{t("New invitation")}</Text>
        <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 10 }}>
          {t("A company that registers with this invitation is verified right away, without the BIN check.")}
        </Text>
        <Field
          placeholder={t("Company name (optional, the account will get this name)")}
          value={company}
          onChangeText={setCompany}
        />
        <Field placeholder={t("Note for yourself (optional), e.g. contact person")} value={note} onChangeText={setNote} />
        <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 6 }}>{t("How many accounts can use it")}</Text>
        <Wrap>
          {[1, 3, 10].map((n) => (
            <View key={n} style={{ marginBottom: 8 }}>
              <Chip label={String(n)} active={uses === n} onPress={() => setUses(n)} />
            </View>
          ))}
        </Wrap>
        <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 6 }}>{t("Valid for")}</Text>
        <Wrap>
          {[7, 30, 90].map((d) => (
            <View key={d} style={{ marginBottom: 8 }}>
              <Chip label={t("{n} days", { n: d })} active={days === d} onPress={() => setDays(d)} />
            </View>
          ))}
        </Wrap>
        <Button title={t("Create invitation")} onPress={create} loading={busy} />
      </Card>

      {invites.length === 0 && <Text style={{ color: colors.muted }}>{t("No invitations yet.")}</Text>}

      {invites.map((i) => {
        const st = inviteState(i);
        const badge =
          st === "active"
            ? { bg: colors.greenBg, fg: colors.green }
            : st === "used"
            ? { bg: colors.brandLight, fg: colors.brandDark }
            : { bg: colors.redBg, fg: colors.red };
        return (
          <View key={i.id + i.used_count + String(i.revoked)} style={{ marginBottom: 10 }}>
            <Card style={i.id === fresh ? { borderColor: colors.brand, borderWidth: 2 } : undefined}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <Text style={{ fontWeight: "700", color: colors.text, flex: 1 }}>
                  {i.company_name || t("Any company")}
                </Text>
                <Badge label={t(STATE_LABEL[st])} bg={badge.bg} fg={badge.fg} />
              </View>
              <Text selectable style={{ fontFamily: Platform.OS === "web" ? "monospace" : undefined, marginTop: 6, color: colors.text }}>
                {i.code}
              </Text>
              <Text selectable style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                {inviteLink(i.code)}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>
                {t("Used {used} of {max}", { used: i.used_count, max: i.max_uses })} ·{" "}
                {t("valid until {date}", { date: new Date(i.expires_at).toLocaleDateString(locale) })}
                {i.note ? ` · ${i.note}` : ""}
              </Text>
              {st === "active" && (
                <View style={{ flexDirection: "row", gap: 16, marginTop: 10 }}>
                  <Text style={{ color: colors.brand, fontWeight: "600" }} onPress={() => shareInvite(i)}>
                    {Platform.OS === "web" ? t("Copy invitation text") : t("Share invitation")}
                  </Text>
                  <Text style={{ color: colors.red, fontWeight: "600" }} onPress={() => revoke(i)}>
                    {t("Revoke")}
                  </Text>
                </View>
              )}
            </Card>
          </View>
        );
      })}
    </>
  );
}
