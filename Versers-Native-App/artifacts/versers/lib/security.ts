const HTML_TAG_REGEX = /<[^>]*>/g;
const SCRIPT_REGEX = /<script[\s\S]*?>[\s\S]*?<\/script>/gi;
const SQL_INJECT_REGEX = /('|--|;|\/\*|\*\/|xp_|EXEC|DROP|ALTER|INSERT|UPDATE|DELETE|SELECT|UNION|CREATE|TRUNCATE)/gi;
const XSS_PATTERNS = /javascript:|data:|vbscript:|onload=|onerror=|onmouseover=/gi;

export function sanitizeText(input: string): string {
  if (!input || typeof input !== "string") return "";
  return input
    .replace(SCRIPT_REGEX, "")
    .replace(HTML_TAG_REGEX, "")
    .replace(XSS_PATTERNS, "")
    .trim();
}

export function sanitizeUsername(input: string): string {
  if (!input) return "";
  return input.replace(/[^a-zA-Z0-9_\.]/g, "").toLowerCase().trim();
}

export function sanitizeDisplayName(input: string): string {
  if (!input) return "";
  return input.replace(HTML_TAG_REGEX, "").replace(XSS_PATTERNS, "").trim();
}

export function sanitizeBio(input: string): string {
  if (!input) return "";
  return input.replace(SCRIPT_REGEX, "").replace(HTML_TAG_REGEX, "").replace(XSS_PATTERNS, "").trim().slice(0, 500);
}

export function sanitizeMessageContent(input: string): string {
  if (!input) return "";
  return input.replace(SCRIPT_REGEX, "").replace(HTML_TAG_REGEX, "").trim().slice(0, 2000);
}

export function isValidEmail(email: string): boolean {
  return /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(email.trim());
}

export function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9_\.]{3,30}$/.test(username);
}

export function isValidPassword(password: string): { valid: boolean; reason?: string } {
  if (password.length < 8) return { valid: false, reason: "At least 8 characters required" };
  if (!/[A-Z]/.test(password)) return { valid: false, reason: "At least one uppercase letter required" };
  if (!/[0-9]/.test(password)) return { valid: false, reason: "At least one number required" };
  return { valid: true };
}

export function maskSensitiveValue(value: string): string {
  if (!value || value.length < 8) return "***";
  return `${value.slice(0, 4)}${"*".repeat(value.length - 8)}${value.slice(-4)}`;
}

export function hasSqlInjection(input: string): boolean {
  return SQL_INJECT_REGEX.test(input);
}
