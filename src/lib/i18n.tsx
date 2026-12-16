import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ru } from "./locales/ru";
import { kk } from "./locales/kk";

// The English text is the key. A missing translation falls back to English.
export type Lang = "en" | "ru" | "kk";
export const LANGS: { key: Lang; label: string; name: string }[] = [
  { key: "kk", label: "Қаз", name: "Қазақша" },
  { key: "ru", label: "Рус", name: "Русский" },
  { key: "en", label: "Eng", name: "English" },
];

const DICTS: Record<Lang, Record<string, string>> = { en: {}, ru, kk };
const LOCALES: Record<Lang, string> = { en: "en-GB", ru: "ru-RU", kk: "kk-KZ" };
const STORAGE_KEY = "stazhka_lang";

// Kept at module level so helpers outside React (alerts, errors, dates) follow the chosen language.
let current: Lang = detect();
export const currentLang = () => current;
export const currentLocale = () => LOCALES[current];

// Short dates like "10 дек." or "10 жел. 2026". Browsers often have no Kazakh month names
// (they print "M12"), so Kazakh is formatted by hand.
const KK_MONTHS = ["қаң.", "ақп.", "нау.", "сәу.", "мам.", "мау.", "шіл.", "там.", "қыр.", "қаз.", "қар.", "жел."];
export function formatDate(value: string | Date, opts: { year?: boolean; time?: boolean } = {}): string {
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";
  if (current === "kk") {
    let out = `${d.getDate()} ${KK_MONTHS[d.getMonth()]}`;
    if (opts.year) out += ` ${d.getFullYear()}`;
    if (opts.time) out += `, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    return out;
  }
  return d.toLocaleString(LOCALES[current], {
    day: "numeric",
    month: "short",
    ...(opts.year ? { year: "numeric" } : {}),
    ...(opts.time ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export type Vars = Record<string, string | number | null | undefined>;

export function translate(lang: Lang, text: string, vars?: Vars): string {
  let out = DICTS[lang][text] ?? text;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v ?? ""));
  return out;
}

// Translation in the current language, for code outside components.
export const tr = (text: string, vars?: Vars) => translate(current, text, vars);

// Finds a known text written in any language (for example a ready-made "Not selected" reason)
// and shows it in `lang`. Free text written by the employer stays as it is.
export function translateKnown(lang: Lang, text: string): string {
  if (DICTS[lang][text]) return DICTS[lang][text];
  for (const d of [ru, kk]) {
    const en = Object.keys(d).find((k) => d[k] === text);
    if (en) return translate(lang, en);
  }
  return text;
}

// The database writes the reminder message in English ("Reminder: I applied on 10 Dec 2026 and ...").
// Show it in the reader's language.
const REMINDER = /^Reminder: I applied on (\d{1,2}) ([A-Za-z]{3}) (\d{4}) and I am still waiting for a reply\. Thank you!$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function translateMessage(lang: Lang, body: string): string {
  const m = body.trim().match(REMINDER);
  if (!m || lang === "en") return body;
  const month = MONTHS.indexOf(m[2][0].toUpperCase() + m[2].slice(1).toLowerCase());
  if (month < 0) return body;
  const prev = current;
  current = lang;
  const date = formatDate(new Date(Number(m[3]), month, Number(m[1])), { year: true });
  current = prev;
  return translate(lang, "Reminder: I applied on {date} and I am still waiting for a reply. Thank you!", { date });
}

// "No experience required (pet projects count)": translates the known part, keeps the note.
export function translateExperience(lang: Lang, text?: string | null): string {
  if (!text) return "";
  const m = text.match(/^(.*?)(\s*\(.*\))?$/);
  if (!m) return text;
  return translate(lang, m[1]) + (m[2] ?? "");
}

function detect(): Lang {
  try {
    const loc = (Intl.DateTimeFormat().resolvedOptions().locale || "").toLowerCase();
    const nav = Platform.OS === "web" && typeof navigator !== "undefined" ? navigator.language.toLowerCase() : "";
    const l = nav || loc;
    if (l.startsWith("kk")) return "kk";
    if (l.startsWith("ru")) return "ru";
  } catch {}
  return "en";
}

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (text: string, vars?: Vars) => string;
}

const LangContext = createContext<Ctx>({ lang: current, setLang: () => {}, t: (s) => s });

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(current);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved === "en" || saved === "ru" || saved === "kk") {
          current = saved;
          setLangState(saved);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    current = lang;
    if (Platform.OS === "web" && typeof document !== "undefined") document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    current = l;
    setLangState(l);
    AsyncStorage.setItem(STORAGE_KEY, l).catch(() => {});
  }, []);

  const t = useCallback((text: string, vars?: Vars) => translate(lang, text, vars), [lang]);

  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export const useT = () => useContext(LangContext);

// Segmented switch: Қаз | Рус | Eng
export function LangSwitcher({ dark }: { dark?: boolean }) {
  const { lang, setLang } = useT();
  return (
    <View
      style={{
        flexDirection: "row",
        borderRadius: 10,
        padding: 2,
        backgroundColor: dark ? "rgba(255,255,255,0.18)" : "#EFE9E0",
      }}
    >
      {LANGS.map((l) => {
        const active = lang === l.key;
        return (
          <Pressable
            key={l.key}
            onPress={() => setLang(l.key)}
            accessibilityLabel={l.name}
            style={{
              paddingHorizontal: 9,
              paddingVertical: 5,
              borderRadius: 8,
              backgroundColor: active ? "#fff" : "transparent",
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "700",
                color: active ? "#B8431F" : dark ? "#fff" : "#6B6358",
              }}
            >
              {l.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
