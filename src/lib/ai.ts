import { supabase } from "./supabase";
import { tr } from "./i18n";

export interface AiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  vacancy_id: string | null;
  created_at: string;
}

// Turns a raw error from the AI service into a short, friendly message in the app language.
// The raw text (model names, JSON, status codes) only goes to the console.
export function friendlyAiError(raw: string): string {
  const m = raw.match(/Daily limit reached \((\d+) messages\)/);
  if (m) return tr("You have used today's AI limit ({n} messages). Please come back tomorrow 🙂", { n: m[1] });
  if (/Please log in/i.test(raw)) return tr("Please log in to use the AI.");
  if (/Nothing to (improve|translate)/i.test(raw)) return tr("Write some text first.");
  console.warn("AI error:", raw);
  return tr("The AI is temporarily unavailable. Please try again in a minute 😔");
}

// Calls the "cv-ai" Edge Function. Throws an Error with a friendly message.
async function call<T>(body: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke("cv-ai", { body });
  if (error) {
    // FunctionsHttpError keeps the response in error.context
    let msg = error.message;
    try {
      const ctx = (error as any).context;
      if (ctx && typeof ctx.json === "function") {
        const j = await ctx.json();
        if (j?.error) msg = j.error;
      }
    } catch {
      /* keep default message */
    }
    throw new Error(friendlyAiError(msg));
  }
  if ((data as any)?.error) throw new Error(friendlyAiError((data as any).error));
  return data as T;
}

export const askCvCoach = (message: string, vacancyId?: string | null) =>
  call<{ reply: string; has_cv: boolean }>({ mode: "chat", message, vacancy_id: vacancyId ?? undefined });

export const polishText = (text: string, section: string) =>
  call<{ reply: string }>({ mode: "polish", text, section });

export const clearCoachChat = () => call<{ ok: boolean }>({ mode: "clear" });

export async function loadCoachHistory(userId: string): Promise<AiMessage[]> {
  const { data } = await supabase
    .from("ai_messages")
    .select("id, role, content, vacancy_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(100);
  return (data ?? []) as AiMessage[];
}

// Translates text written by people (vacancies, chat messages) with the same AI.
// Results are kept in memory, so the same text is translated only once per session.
const translated = new Map<string, string>();
export async function translateText(text: string, target: "en" | "ru" | "kk"): Promise<string> {
  const key = target + "\u0000" + text;
  const hit = translated.get(key);
  if (hit) return hit;
  let res: { reply: string };
  try {
    res = await call<{ reply: string }>({ mode: "translate", text, target });
  } catch (e: any) {
    console.warn("Translate failed:", e?.message);
    throw new Error(tr("Could not translate right now. Please try again a bit later 😔"));
  }
  translated.set(key, res.reply);
  return res.reply;
}
