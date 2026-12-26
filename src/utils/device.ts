import { Capacitor } from "@capacitor/core";
import { Device } from "@capacitor/device";
import { APP_ID, FIREBASE_RTDB_BASE_URL, UserIdentity } from "../types/havyn";

const IDENTITY_KEYS = {
  userName: "havyn_user_name",
  userId: "havyn_user_id",
  deviceId: "havyn_device_id",
  registeredFlag: "havyn_registry_sent_v1",
  dismissedWarnings: "havyn_dismissed_warnings_v1",
  dismissedPopups: "havyn_dismissed_popups_v1",
  dismissedBanner: "havyn_dismissed_banner_v1",
  dailyCountPrefix: "havyn_daily_msg_count_",
} as const;

// Deterministic FNV-1a 32-bit hash folded into a 4-character uppercase hex code (desktop web fallback)
function hashToHex4(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const unsigned = hash >>> 0;
  // Fold upper and lower 16 bits for strong distribution in 4 hex chars
  const folded = ((unsigned >>> 16) ^ (unsigned & 0xffff)) & 0xffff;
  return folded.toString(16).toUpperCase().padStart(4, "0");
}

// Deterministic 8-character uppercase hex hash using SHA-256 (with FNV-1a 32-bit fallback)
async function hashToHex8(input: string): Promise<string> {
  try {
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const data = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest("SHA-256", data);
      const bytes = new Uint8Array(digest);
      return Array.from(bytes.slice(0, 4), (b) => b.toString(16).toUpperCase().padStart(2, "0")).join("");
    }
  } catch {
    // Fall back to deterministic FNV-1a 32-bit hex below
  }
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(8, "0");
}

function computeWebViewFingerprint(): string {
  try {
    const ua = typeof navigator !== "undefined" ? navigator.userAgent || "unknown-ua" : "ssr-ua";
    const screenDim =
      typeof screen !== "undefined" ? `${screen.width || 0}x${screen.height || 0}` : "0x0";
    const cores =
      typeof navigator !== "undefined" ? String(navigator.hardwareConcurrency || 0) : "0";
    const tz =
      typeof Intl !== "undefined"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
        : "UTC";

    const rawSignature = `${ua}|${screenDim}|${cores}|${tz}`;
    return `DEV-${hashToHex4(rawSignature)}`;
  } catch {
    return "DEV-0000";
  }
}

/**
 * Resolves a permanent native Android/iOS hardware Device ID (DEV-XXXXXXXX)
 * using @capacitor/device so uninstalling/reinstalling cannot bypass bans and
 * identical phone models never collide. Falls back to the deterministic WebView
 * fingerprint only when running in a standard desktop web browser.
 */
export async function computeDeviceFingerprint(): Promise<string> {
  try {
    if (Capacitor.isNativePlatform()) {
      const info = await Device.getId();
      const nativeId = typeof info?.identifier === "string" ? info.identifier.trim() : "";
      if (nativeId) {
        const hex8 = await hashToHex8(`havyn-native:${nativeId}`);
        return `DEV-${hex8}`;
      }
    }
  } catch {
    // Fall back to deterministic WebView fingerprint below
  }
  return computeWebViewFingerprint();
}

export function generateUserId(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  const suffix = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `HVN-${suffix}`;
}

export function loadOrCreateDeviceId(): string {
  try {
    const cached = localStorage.getItem(IDENTITY_KEYS.deviceId);
    if (cached && /^DEV-[0-9A-F]{8}$/.test(cached)) {
      return cached;
    }
  } catch {
    // Ignore storage errors
  }
  const computed = computeWebViewFingerprint();
  try {
    localStorage.setItem(IDENTITY_KEYS.deviceId, computed);
  } catch {
    // Ignore storage errors
  }
  return computed;
}

export async function resolveAndPersistDeviceId(): Promise<string> {
  const computed = await computeDeviceFingerprint();
  try {
    localStorage.setItem(IDENTITY_KEYS.deviceId, computed);
  } catch {
    // Ignore storage errors
  }
  return computed;
}

export function loadUserIdentity(): UserIdentity | null {
  try {
    const userId = localStorage.getItem(IDENTITY_KEYS.userId) || "";
    const userName = localStorage.getItem(IDENTITY_KEYS.userName) || "";
    const deviceId = loadOrCreateDeviceId();
    if (!userId && !userName) return null;
    return { userName, userId, deviceId };
  } catch {
    return null;
  }
}

export function saveUserIdentity(identity: UserIdentity): void {
  try {
    localStorage.setItem(IDENTITY_KEYS.userName, identity.userName.trim());
    localStorage.setItem(IDENTITY_KEYS.userId, identity.userId.trim());
    localStorage.setItem(IDENTITY_KEYS.deviceId, identity.deviceId.trim());
  } catch {
    // Ignore storage errors
  }
}

export function hasRegisteredWithCommandCenter(): boolean {
  try {
    return localStorage.getItem(IDENTITY_KEYS.registeredFlag) === "1";
  } catch {
    return false;
  }
}

// Irreversible one-way SHA-256 hash of the API key (never transmits plaintext keys externally)
export async function hashApiKey(apiKey: string): Promise<string> {
  const normalized = `havyn-key:${apiKey.trim()}`;
  try {
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const data = new TextEncoder().encode(normalized);
      const digest = await crypto.subtle.digest("SHA-256", data);
      const bytes = new Uint8Array(digest);
      return Array.from(bytes.slice(0, 8), (b) => b.toString(16).toUpperCase().padStart(2, "0")).join("");
    }
  } catch {
    // Fallback below
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (
    (h1 >>> 0).toString(16).toUpperCase().padStart(8, "0") +
    (h2 >>> 0).toString(16).toUpperCase().padStart(8, "0")
  );
}

export function maskApiKey(apiKey?: string): string {
  const trimmed = apiKey?.trim() || "";
  if (!trimmed) return "";
  if (trimmed.length >= 12) {
    return `${trimmed.slice(0, 4)}...${trimmed.slice(-4)}`;
  }
  return "****";
}

export async function registerUserToCommandCenter(payload: {
  name: string;
  id: string;
  deviceId: string;
  apiKey?: string;
}): Promise<void> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return;
  }
  try {
    const cleanId = payload.id.trim();
    const cleanName = payload.name.trim();
    const cleanDeviceId = payload.deviceId.trim();
    if (!cleanId) return;

    const keyHash = payload.apiKey?.trim() ? await hashApiKey(payload.apiKey) : "";
    const maskedKey = maskApiKey(payload.apiKey);
    const url = `${FIREBASE_RTDB_BASE_URL}/users/${APP_ID}/${encodeURIComponent(cleanId)}.json`;

    await fetch(url, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        appId: APP_ID,
        userId: cleanId,
        id: cleanId,
        deviceId: cleanDeviceId,
        userName: cleanName,
        name: cleanName,
        keyHash,
        maskedKey,
        status: "online",
        timestamp: Date.now(),
      }),
    });
    try {
      localStorage.setItem(IDENTITY_KEYS.registeredFlag, "1");
    } catch {
      // Ignore storage errors
    }
  } catch {
    // Silent fire-and-forget registration/heartbeat; never block user entry
  }
}

export async function lookupReturningUser(params: {
  apiKey: string;
  deviceId: string;
}): Promise<{ name: string; id: string; deviceId?: string } | null> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return null;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 6000);
  try {
    const targetKeyHash = params.apiKey.trim()
      ? (await hashApiKey(params.apiKey)).trim().toUpperCase()
      : "";
    const targetDeviceId = params.deviceId.trim().toUpperCase();

    const url = `${FIREBASE_RTDB_BASE_URL}/users/${APP_ID}.json`;
    const res = await fetch(url, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return null;

    const data = (await res.json()) as Record<string, unknown> | null;
    if (!data || typeof data !== "object") return null;

    let bestMatch: {
      name: string;
      id: string;
      deviceId?: string;
      timestamp: number;
      keyMatched: boolean;
    } | null = null;

    for (const [recordKey, rawEntry] of Object.entries(data)) {
      if (!rawEntry || typeof rawEntry !== "object") continue;
      const entry = rawEntry as {
        name?: unknown;
        userName?: unknown;
        id?: unknown;
        userId?: unknown;
        deviceId?: unknown;
        keyHash?: unknown;
        timestamp?: unknown;
      };

      const name =
        typeof entry.userName === "string" && entry.userName.trim()
          ? entry.userName.trim()
          : typeof entry.name === "string"
          ? entry.name.trim()
          : "";
      const id =
        typeof entry.userId === "string" && entry.userId.trim()
          ? entry.userId.trim()
          : typeof entry.id === "string" && entry.id.trim()
          ? entry.id.trim()
          : recordKey.trim();

      const entryDevice =
        typeof entry.deviceId === "string" ? entry.deviceId.trim().toUpperCase() : "";
      const entryKeyHash =
        typeof entry.keyHash === "string" ? entry.keyHash.trim().toUpperCase() : "";

      if (!name || !id) continue;

      const keyMatched = Boolean(targetKeyHash && entryKeyHash && entryKeyHash === targetKeyHash);
      const deviceMatched = Boolean(
        targetDeviceId && entryDevice && entryDevice === targetDeviceId
      );

      if (!keyMatched && !deviceMatched) continue;

      const ts = typeof entry.timestamp === "number" && Number.isFinite(entry.timestamp) ? entry.timestamp : 0;
      if (
        !bestMatch ||
        (keyMatched && !bestMatch.keyMatched) ||
        (keyMatched === bestMatch.keyMatched && ts >= bestMatch.timestamp)
      ) {
        bestMatch = {
          name,
          id,
          deviceId: entryDevice || undefined,
          timestamp: ts,
          keyMatched,
        };
      }
    }

    return bestMatch
      ? { name: bestMatch.name, id: bestMatch.id, deviceId: bestMatch.deviceId }
      : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

// Daily message cap helpers
function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${IDENTITY_KEYS.dailyCountPrefix}${y}-${m}-${d}`;
}

export function getDailyMessageCount(): number {
  try {
    const raw = localStorage.getItem(getTodayKey());
    const n = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function incrementDailyMessageCount(): number {
  const next = getDailyMessageCount() + 1;
  try {
    localStorage.setItem(getTodayKey(), String(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

// Dismissed alerts storage
function loadStringList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function saveStringList(key: string, items: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items.slice(-200)));
  } catch {
    // Ignore storage errors
  }
}

export function loadDismissedWarningIds(): string[] {
  return loadStringList(IDENTITY_KEYS.dismissedWarnings);
}

export function addDismissedWarningId(id: string): string[] {
  const existing = loadDismissedWarningIds();
  if (existing.includes(id)) return existing;
  const next = [...existing, id];
  saveStringList(IDENTITY_KEYS.dismissedWarnings, next);
  return next;
}

export function loadDismissedPopupIds(): string[] {
  return loadStringList(IDENTITY_KEYS.dismissedPopups);
}

export function addDismissedPopupId(id: string): string[] {
  const existing = loadDismissedPopupIds();
  if (existing.includes(id)) return existing;
  const next = [...existing, id];
  saveStringList(IDENTITY_KEYS.dismissedPopups, next);
  return next;
}

export function loadDismissedBanner(): string {
  try {
    return localStorage.getItem(IDENTITY_KEYS.dismissedBanner) || "";
  } catch {
    return "";
  }
}

export function saveDismissedBanner(text: string): void {
  try {
    localStorage.setItem(IDENTITY_KEYS.dismissedBanner, text);
  } catch {
    // Ignore storage errors
  }
}

// Semver compare: returns -1 if a < b, 0 if equal, 1 if a > b
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va < vb) return -1;
    if (va > vb) return 1;
  }
  return 0;
}

export function safeExternalUrl(raw: string | undefined, fallback: string): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    // Invalid URL
  }
  return fallback;
}
