export type VacancyType = "internship" | "part-time" | "full-time";
export type AppStatus = "sent" | "viewed" | "replied" | "rejected";
export type ExperienceLevel = "none" | "up_to_6_months" | "up_to_1_year";

export interface Vacancy {
  id: string;
  title: string;
  company_name: string;
  type: VacancyType;
  is_remote: boolean;
  city: string | null;
  category: string | null;
  required_experience: string;
  experience_level: ExperienceLevel;
  tasks: string;
  pay: string | null;
  is_paid: boolean;
  duration: string | null;
  expected_response_days: number | null;
  contact_link: string | null;
  skills_wanted: string | null;
  employer_id: string | null;
  employer_confirmed: boolean;
  employer_verified: boolean;
  beginner_reasons: string[] | null;
  hours_per_week: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string | null;
  role: "student" | "employer";
  full_name: string | null;
  headline: string | null;
  about: string | null;
  university: string | null;
  study_year: string | null;
  city: string | null;
  skills: string | null;
  resume_path: string | null;
  resume_name: string | null;
  company_name: string | null;
  visible_to_employers: boolean;
  is_admin: boolean;
  cv_data: CvData | null;
  cv_template: string | null;
  company_bin: string | null;
  company_website: string | null;
  company_phone: string | null;
  verification_status: "unverified" | "pending" | "verified" | "rejected";
  verification_note: string | null;
  verification_doc_path: string | null;
  verified_at: string | null;
  avatar_url?: string | null;
}

export interface CvData {
  phone?: string;
  links?: string;
  summary?: string;
  education?: { school: string; degree: string; years: string; details: string }[];
  experience?: { role: string; org: string; years: string; details: string }[];
  projects?: { name: string; link: string; details: string }[];
  languages?: { name: string; level: string }[];
  lang?: "en" | "ru" | "kk"; // language of the CV headings
}

export interface Application {
  id: string;
  user_id: string;
  vacancy_id: string;
  status: AppStatus;
  note: string | null;
  resume_path: string | null;
  resume_name: string | null;
  viewed_at: string | null;
  replied_at: string | null;
  rejected_at?: string | null;
  rejection_reason?: string | null;
  nudged_at: string | null;
  nudge_count: number;
  created_at: string;
  updated_at: string;
  vacancies?: Partial<Vacancy>;
  profiles?: Partial<Profile>;
}

export interface Message {
  id: string;
  application_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}
