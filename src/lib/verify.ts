// Checks used when reviewing employers. They are signals for a human reviewer, not proof.

// Kazakhstan BIN / IIN: 12 digits, the last one is a control digit.
export function isValidKzBin(bin?: string | null): boolean {
  if (!bin || !/^\d{12}$/.test(bin)) return false;
  const d = bin.split("").map(Number);
  const w1 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const w2 = [3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 2];
  let s = d.slice(0, 11).reduce((acc, x, i) => acc + x * w1[i], 0) % 11;
  if (s === 10) {
    s = d.slice(0, 11).reduce((acc, x, i) => acc + x * w2[i], 0) % 11;
    if (s === 10) return false;
  }
  return s === d[11];
}

const FREE_MAIL = [
  "gmail.com", "mail.ru", "bk.ru", "inbox.ru", "list.ru", "yandex.ru", "yandex.kz", "ya.ru",
  "outlook.com", "hotmail.com", "live.com", "icloud.com", "yahoo.com", "proton.me", "protonmail.com", "tut.by",
];

export function hostOf(url?: string | null): string {
  if (!url) return "";
  try {
    const u = new URL(/^https?:\/\//i.test(url) ? url : "https://" + url);
    return u.hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

// `text` is English; show it with t(text, vars).
export type Signal = { ok: boolean | null; text: string; vars?: Record<string, string> };

export function employerSignals(p: {
  email?: string | null;
  company_bin?: string | null;
  company_website?: string | null;
  company_phone?: string | null;
  verification_doc_path?: string | null;
}): Signal[] {
  const out: Signal[] = [];
  out.push(
    p.company_bin
      ? isValidKzBin(p.company_bin)
        ? { ok: true, text: "BIN has a valid format and control digit. Still check the name in the state register." }
        : { ok: false, text: "BIN is not valid." }
      : { ok: false, text: "No BIN given." }
  );
  const domain = (p.email ?? "").split("@")[1]?.toLowerCase() ?? "";
  const site = hostOf(p.company_website);
  if (!domain) out.push({ ok: false, text: "No email." });
  else if (FREE_MAIL.includes(domain)) out.push({ ok: null, text: "Free email ({domain}). Ask for a company email or documents.", vars: { domain } });
  else if (site && (site === domain || site.endsWith("." + domain) || domain.endsWith("." + site)))
    out.push({ ok: true, text: "Email domain matches the website ({domain}).", vars: { domain } });
  else if (site) out.push({ ok: false, text: "Email domain ({domain}) does not match the website ({site}).", vars: { domain, site } });
  else out.push({ ok: null, text: "Company email ({domain}), but no website to compare.", vars: { domain } });
  out.push(p.company_website ? { ok: null, text: "Open the website and check it is real and mentions this company." } : { ok: false, text: "No website." });
  out.push(p.company_phone ? { ok: null, text: "Call or message the phone number to confirm." } : { ok: false, text: "No phone number." });
  out.push(p.verification_doc_path ? { ok: true, text: "A document was uploaded. Open and read it." } : { ok: null, text: "No document uploaded." });
  return out;
}
