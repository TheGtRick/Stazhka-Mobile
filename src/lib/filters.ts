import type { Vacancy } from "./types";
import { levelRank } from "./constants";

export interface Filters {
  categories: string[];
  maxLevel: number | null; // show roles that need at most this much experience
  location: "any" | "Almaty" | "Astana" | "remote";
  paidOnly: boolean;
  verifiedOnly: boolean;
}

export const emptyFilters: Filters = {
  categories: [],
  maxLevel: null,
  location: "any",
  paidOnly: false,
  verifiedOnly: false,
};

export function countActive(f: Filters): number {
  return (
    f.categories.length +
    (f.maxLevel !== null ? 1 : 0) +
    (f.location !== "any" ? 1 : 0) +
    (f.paidOnly ? 1 : 0) +
    (f.verifiedOnly ? 1 : 0)
  );
}

export function applyFilters(list: Vacancy[], f: Filters): Vacancy[] {
  return list.filter((v) => {
    if (f.categories.length && !(v.category && f.categories.includes(v.category))) return false;
    if (f.maxLevel !== null && levelRank(v.experience_level) > f.maxLevel) return false;
    if (f.location === "remote" && !v.is_remote) return false;
    if ((f.location === "Almaty" || f.location === "Astana") && (v.is_remote || v.city !== f.location))
      return false;
    if (f.paidOnly && !v.is_paid) return false;
    if (f.verifiedOnly && !v.employer_verified) return false;
    return true;
  });
}
