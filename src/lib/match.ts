import { splitSkills } from "./constants";

export interface SkillMatch {
  matched: string[];
  missing: string[];
  percent: number | null; // null when the vacancy lists no skills
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9а-яәғқңөұүһі+#. ]/gi, "").trim();

// Simple, transparent match: a wanted skill counts when one of your skills contains it or the other way round.
export function matchSkills(profileSkills?: string | null, wanted?: string | null): SkillMatch {
  const mine = splitSkills(profileSkills).map(norm).filter(Boolean);
  const need = splitSkills(wanted);
  if (!need.length) return { matched: [], missing: [], percent: null };
  const matched: string[] = [];
  const missing: string[] = [];
  need.forEach((n) => {
    const nn = norm(n);
    const hit = mine.some((m) => m === nn || m.includes(nn) || nn.includes(m));
    (hit ? matched : missing).push(n);
  });
  return { matched, missing, percent: Math.round((matched.length / need.length) * 100) };
}
