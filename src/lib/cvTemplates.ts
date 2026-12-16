import type { CvData, Profile } from "./types";
import { splitSkills } from "./constants";
import { Lang, translate } from "./i18n";

// Section headings are written in the CV language (cv.lang), which can differ from the app language.
let H = (text: string) => text;

export const CV_TEMPLATES = [
  { key: "classic", name: "Classic", note: "One column. The safest choice for automated screening." },
  { key: "modern", name: "Modern", note: "Blue sidebar with skills. Looks bold on screen." },
  { key: "minimal", name: "Minimal", note: "Light and airy, with a thin accent line." },
] as const;

const esc = (s?: string | null) =>
  (s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Several lines become bullet points, one line stays a paragraph.
function body(text?: string | null): string {
  const lines = (text ?? "").split(/\r?\n/).map((l) => l.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);
  if (!lines.length) return "";
  if (lines.length === 1) return `<p>${esc(lines[0])}</p>`;
  return `<ul>${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`;
}

interface Model {
  name: string;
  headline: string;
  contact: string[];
  summary: string;
  education: { title: string; sub: string; years: string; details: string }[];
  experience: { title: string; sub: string; years: string; details: string }[];
  projects: { title: string; sub: string; years: string; details: string }[];
  skills: string[];
  languages: string[];
}

export function buildModel(p: Partial<Profile>, cv: CvData): Model {
  const education = (cv.education ?? [])
    .filter((e) => e.school || e.degree)
    .map((e) => ({ title: e.school, sub: e.degree, years: e.years, details: e.details }));
  if (!education.length && p.university) {
    education.push({ title: p.university, sub: p.study_year ? H(p.study_year) : "", years: "", details: "" });
  }
  return {
    name: p.full_name || H("Your Name"),
    headline: p.headline ?? "",
    contact: [p.email, cv.phone, p.city ? H(p.city) : null, cv.links].filter(Boolean) as string[],
    summary: cv.summary || p.about || "",
    education,
    experience: (cv.experience ?? [])
      .filter((e) => e.role || e.org)
      .map((e) => ({ title: e.role, sub: e.org, years: e.years, details: e.details })),
    projects: (cv.projects ?? [])
      .filter((e) => e.name)
      .map((e) => ({ title: e.name, sub: e.link, years: "", details: e.details })),
    skills: splitSkills(p.skills),
    languages: (cv.languages ?? []).filter((l) => l.name).map((l) => (l.level ? `${l.name} (${l.level})` : l.name)),
  };
}

function entries(list: Model["education"]) {
  return list
    .map(
      (e) => `<div class="entry">
        <div class="row"><b>${esc(e.title)}</b><span class="yrs">${esc(e.years)}</span></div>
        ${e.sub ? `<div class="sub">${esc(e.sub)}</div>` : ""}
        ${body(e.details)}
      </div>`
    )
    .join("");
}

function sec(title: string, html: string) {
  return html ? `<section><h2>${title}</h2>${html}</section>` : "";
}

const BASE = `
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; color: #1F2430; font-size: 10.5pt; line-height: 1.38; }
  p { margin: 2px 0; } ul { margin: 3px 0 0 16px; padding: 0; } li { margin: 1px 0; }
  .row { display: flex; justify-content: space-between; gap: 12px; }
  .yrs { color: #6B6358; font-size: 9.5pt; white-space: nowrap; }
  .sub { color: #4A4A55; }
  .entry { margin-bottom: 9px; page-break-inside: avoid; }
  .chips span { display: inline-block; margin: 0 6px 4px 0; }
`;

function classic(m: Model): string {
  return `<html><head><meta charset="utf-8"/><style>${BASE}
    body { font-family: Georgia, 'Times New Roman', serif; padding: 40px 48px; }
    header { text-align: center; border-bottom: 2px solid #B8431F; padding-bottom: 10px; margin-bottom: 10px; }
    h1 { margin: 0; font-size: 24pt; letter-spacing: 1px; color: #1F2430; }
    .hl { font-size: 11.5pt; color: #4A4A55; margin-top: 2px; }
    .ct { font-size: 9.5pt; color: #4A4A55; margin-top: 6px; }
    h2 { font-size: 10.5pt; letter-spacing: 2px; text-transform: uppercase; color: #B8431F; border-bottom: 1px solid #E0D6C8; padding-bottom: 2px; margin: 14px 0 6px; }
  </style></head><body>
  <header><h1>${esc(m.name)}</h1>${m.headline ? `<div class="hl">${esc(m.headline)}</div>` : ""}
  <div class="ct">${m.contact.map(esc).join("  |  ")}</div></header>
  ${sec(H("Summary"), m.summary ? `<p>${esc(m.summary)}</p>` : "")}
  ${sec(H("Education"), entries(m.education))}
  ${sec(H("Experience"), entries(m.experience))}
  ${sec(H("Projects"), entries(m.projects))}
  ${sec(H("Skills"), m.skills.length ? `<p>${m.skills.map(esc).join(", ")}</p>` : "")}
  ${sec(H("Languages"), m.languages.length ? `<p>${m.languages.map(esc).join(", ")}</p>` : "")}
  </body></html>`;
}

function modern(m: Model): string {
  const side = (title: string, items: string[]) =>
    items.length ? `<h3>${title}</h3>${items.map((i) => `<div class="si">${esc(i)}</div>`).join("")}` : "";
  return `<html><head><meta charset="utf-8"/><style>${BASE}
    body { font-family: Helvetica, Arial, sans-serif; }
    .page { display: flex; min-height: 842px; }
    aside { width: 32%; background: #1F2430; color: #F5EFE8; padding: 40px 22px; }
    aside h3 { font-size: 9.5pt; letter-spacing: 2px; text-transform: uppercase; color: #F5B7A3; margin: 18px 0 6px; }
    .si { font-size: 9.5pt; margin-bottom: 4px; word-break: break-word; }
    main { flex: 1; padding: 40px 32px; }
    h1 { margin: 0; font-size: 25pt; color: #1F2430; line-height: 1.1; }
    .hl { color: #E85D3F; font-size: 12pt; margin-top: 4px; font-weight: bold; }
    h2 { font-size: 11pt; letter-spacing: 2px; text-transform: uppercase; color: #E85D3F; margin: 18px 0 6px; }
    h2::after { content: ""; display: block; width: 34px; height: 3px; background: #E85D3F; margin-top: 3px; }
  </style></head><body><div class="page">
  <aside>${side(H("Contact"), m.contact)}${side(H("Skills"), m.skills)}${side(H("Languages"), m.languages)}</aside>
  <main><h1>${esc(m.name)}</h1>${m.headline ? `<div class="hl">${esc(m.headline)}</div>` : ""}
  ${sec(H("Profile"), m.summary ? `<p>${esc(m.summary)}</p>` : "")}
  ${sec(H("Education"), entries(m.education))}
  ${sec(H("Experience"), entries(m.experience))}
  ${sec(H("Projects"), entries(m.projects))}
  </main></div></body></html>`;
}

function minimal(m: Model): string {
  return `<html><head><meta charset="utf-8"/><style>${BASE}
    body { font-family: Helvetica, Arial, sans-serif; padding: 44px 52px; border-top: 10px solid #E85D3F; }
    h1 { margin: 0; font-size: 26pt; font-weight: 300; color: #1F2430; }
    .hl { font-size: 12pt; color: #E85D3F; margin-top: 2px; }
    .ct { font-size: 9.5pt; color: #6B6358; margin: 6px 0 4px; }
    h2 { font-size: 9.5pt; letter-spacing: 3px; text-transform: uppercase; color: #6B6358; font-weight: 600; margin: 18px 0 6px; }
    .chips span { background: #FDE9E2; color: #B8431F; border-radius: 10px; padding: 2px 9px; font-size: 9.5pt; }
  </style></head><body>
  <h1>${esc(m.name)}</h1>${m.headline ? `<div class="hl">${esc(m.headline)}</div>` : ""}
  <div class="ct">${m.contact.map(esc).join("   ·   ")}</div>
  ${sec(H("About"), m.summary ? `<p>${esc(m.summary)}</p>` : "")}
  ${sec(H("Education"), entries(m.education))}
  ${sec(H("Experience"), entries(m.experience))}
  ${sec(H("Projects"), entries(m.projects))}
  ${sec(H("Skills"), m.skills.length ? `<div class="chips">${m.skills.map((s) => `<span>${esc(s)}</span>`).join("")}</div>` : "")}
  ${sec(H("Languages"), m.languages.length ? `<p>${m.languages.map(esc).join("  ·  ")}</p>` : "")}
  </body></html>`;
}

export function renderCvHtml(profile: Partial<Profile>, cv: CvData, template: string, lang: Lang = "en"): string {
  H = (text: string) => translate(lang, text);
  const m = buildModel(profile, cv);
  const html = template === "modern" ? modern(m) : template === "minimal" ? minimal(m) : classic(m);
  return html.replace("<html>", `<html lang="${lang}">`);
}

