// Warm Paper palette: warm off-white background, charcoal text, one coral accent.
// Green is reserved for "verified" / "beginner-friendly" so green always means trust.
export const colors = {
  brand: "#E85D3F",
  brandDark: "#B8431F",
  brandLight: "#FDE9E2",
  navy: "#1F2430",
  accent: "#F59E7F",
  bg: "#FAF7F2",
  card: "#FFFFFF",
  border: "#E8E0D5",
  text: "#1F2430",
  muted: "#6B6358",
  soft: "#FBF8F4",
  green: "#047857",
  greenBg: "#D1FAE5",
  amber: "#92400E",
  amberBg: "#FEF3C7",
  red: "#DC2626",
  redBg: "#FEE2E2",
};

export const shadow = {
  shadowColor: "#3B2A1A",
  shadowOpacity: 0.07,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
};

export const statusStyle: Record<string, { bg: string; fg: string; label: string }> = {
  sent: { bg: "#EFE9E0", fg: "#5B5348", label: "Sent" },
  viewed: { bg: colors.amberBg, fg: colors.amber, label: "Viewed by employer" },
  replied: { bg: colors.greenBg, fg: colors.green, label: "Employer replied" },
  rejected: { bg: colors.redBg, fg: colors.red, label: "Not selected" },
};
