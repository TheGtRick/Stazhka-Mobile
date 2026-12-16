import { tr } from "./i18n";

export const CATEGORIES = [
  "Marketing",
  "IT & Software",
  "Design",
  "Sales",
  "Customer Support",
  "Finance & Accounting",
  "HR",
  "Media & Content",
  "Operations",
  "Education",
];

export const EXPERIENCE_LEVELS = [
  { key: "none", label: "No experience", rank: 0 },
  { key: "up_to_6_months", label: "Up to 6 months", rank: 1 },
  { key: "up_to_1_year", label: "Up to 1 year", rank: 2 },
] as const;

export const levelLabel = (key?: string | null) =>
  tr(EXPERIENCE_LEVELS.find((l) => l.key === key)?.label ?? "No experience");

export const levelRank = (key?: string | null) =>
  EXPERIENCE_LEVELS.find((l) => l.key === key)?.rank ?? 0;

export const STAGES = ["1st year", "2nd year", "3rd year", "4th year", "Recent graduate", "Graduate"];
export const CITIES = ["Almaty", "Astana", "Other"];

export const TYPE_LABEL: Record<string, string> = {
  internship: "Internship",
  "part-time": "Part-time",
  "full-time": "Full-time",
};

export const splitSkills = (s?: string | null): string[] =>
  (s ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

// Why a role is beginner-friendly. Employers tick these; students see them as proof.
export const BEGINNER_REASONS: { key: string; label: string; icon: string }[] = [
  { key: "no_experience_needed", label: "No work experience needed", icon: "school-outline" },
  { key: "projects_count", label: "Study projects count as experience", icon: "folder-open-outline" },
  { key: "training_provided", label: "Training is provided", icon: "book-outline" },
  { key: "mentor_assigned", label: "A mentor or senior colleague helps you", icon: "people-outline" },
  { key: "flexible_schedule", label: "Flexible schedule for students", icon: "time-outline" },
];

export const reasonLabel = (key: string) => tr(BEGINNER_REASONS.find((r) => r.key === key)?.label ?? key);
