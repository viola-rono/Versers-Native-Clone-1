const shared = {
  primary: "#8B5CF6",
  primaryForeground: "#FFFFFF",
  accent: "#6D28D9",
  accentForeground: "#FFFFFF",
  destructive: "#EF4444",
  destructiveForeground: "#FFFFFF",
  online: "#22C55E",
  verified: "#60A5FA",
};

const colors = {
  light: {
    text: "#F1F5F9",
    tint: "#8B5CF6",
    background: "#0A0A0F",
    foreground: "#F1F5F9",
    card: "#13131F",
    cardForeground: "#F1F5F9",
    secondary: "#1C1C2E",
    secondaryForeground: "#A5B4FC",
    muted: "#1C1C2E",
    mutedForeground: "#6B7280",
    border: "#1F1F3A",
    input: "#1C1C2E",
    ...shared,
  },
  dark: {
    text: "#F1F5F9",
    tint: "#8B5CF6",
    background: "#0A0A0F",
    foreground: "#F1F5F9",
    card: "#13131F",
    cardForeground: "#F1F5F9",
    secondary: "#1C1C2E",
    secondaryForeground: "#A5B4FC",
    muted: "#1C1C2E",
    mutedForeground: "#6B7280",
    border: "#1F1F3A",
    input: "#1C1C2E",
    ...shared,
  },
  radius: 14,
};

export default colors;
