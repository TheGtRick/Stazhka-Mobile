import { supabase } from "./supabase";
import { tr } from "./i18n";

export interface AiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  vacancy_id: string | null;
  created_at: string;
}

// Calls the "cv-ai" Edge Function. Throws an Error with a readable message.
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
    if (/non-2xx|Failed to send|FunctionsFetchError/i.test(msg)) {
      msg = tr("Could not reach the AI service. Check your internet and that the cv-ai function is deployed.");
    }
    throw new Error(msg);
  }
  if ((data as any)?.error) throw new Error((data as any).error);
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
