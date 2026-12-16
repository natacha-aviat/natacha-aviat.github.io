const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

export function normalizeCode(code) {
  return String(code || "").trim().toLowerCase();
}

export function createCode() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => ALPHABET[byte % ALPHABET.length]).join("");
}

export async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function emailFromCode(code) {
  return `${await sha256(normalizeCode(code))}@session.diskuti`;
}

export function detectLanguage(text) {
  if (/[àâäçéèêëïîôùûüœ]/i.test(text)) return "fr";
  if (/[äöüß]/i.test(text)) return "de";
  if (/[¿¡ñ]/i.test(text)) return "es";
  return "en";
}

export function ago(timestamp, now = Date.now()) {
  const seconds = Math.max(0, (now - timestamp) / 1000);
  if (seconds < 45) return "now";
  if (seconds < 3600) return `${Math.max(1, Math.round(seconds / 60))} min`;
  if (seconds < 86400) return `${Math.max(1, Math.round(seconds / 3600))}h`;
  if (seconds < 172800) return "yesterday";
  return `${Math.round(seconds / 86400)}d`;
}

export function isOnline(lastSeen, now = Date.now()) {
  return Boolean(lastSeen) && now - lastSeen < 45000;
}
