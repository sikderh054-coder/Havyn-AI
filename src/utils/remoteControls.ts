import {
  APP_ID,
  BRAND,
  BannedUserEntry,
  REMOTE_CONTROLS_BASE_URL,
  RemoteAppControls,
  UserIdentity,
  UserWarningEntry,
} from "../types/havyn";

export const DEFAULT_REMOTE_CONTROLS: RemoteAppControls = {
  appEnabled: true,
  maintenanceMode: false,
  forceUpdate: false,
  updateUrl: BRAND.storeUrl,
  bannedUsers: [],
  userWarnings: [],
  features: {
    liveWeb: true,
    voiceMode: true,
    studyLab: true,
  },
  noticeBanner: "",
  urgentPopup: null,
  remoteSystemNote: "",
  dailyMessageLimit: 0,
};

function parseControlsEntry(raw: unknown): RemoteAppControls | null {
  if (!raw || typeof raw !== "object") return null;
  const root = raw as Record<string, unknown>;
  const nested =
    root.controls && typeof root.controls === "object"
      ? (root.controls as Record<string, unknown>)[APP_ID]
      : undefined;
  const direct = root[APP_ID];
  const entry = (direct && typeof direct === "object" ? direct : nested) as
    | Record<string, unknown>
    | undefined;

  if (!entry || typeof entry !== "object") return null;

  const featuresObj =
    entry.features && typeof entry.features === "object"
      ? (entry.features as Record<string, unknown>)
      : {};

  const bannedUsers = Array.isArray(entry.bannedUsers)
    ? entry.bannedUsers
        .filter((u): u is Record<string, unknown> => Boolean(u) && typeof u === "object")
        .map((u): BannedUserEntry => ({
          id: typeof u.id === "string" ? u.id.trim() : undefined,
          deviceId: typeof u.deviceId === "string" ? u.deviceId.trim() : undefined,
          name: typeof u.name === "string" ? u.name.trim() : undefined,
          reason: typeof u.reason === "string" ? u.reason.trim() : undefined,
          expiresAt:
            typeof u.expiresAt === "number" || typeof u.expiresAt === "string"
              ? u.expiresAt
              : null,
        }))
    : [];

  const userWarnings = Array.isArray(entry.userWarnings)
    ? entry.userWarnings
        .filter(
          (w): w is Record<string, unknown> =>
            Boolean(w) &&
            typeof w === "object" &&
            typeof w.id === "string" &&
            typeof w.message === "string"
        )
        .map((w): UserWarningEntry => ({
          id: (w.id as string).trim(),
          userId: typeof w.userId === "string" ? w.userId.trim() : undefined,
          deviceId: typeof w.deviceId === "string" ? w.deviceId.trim() : undefined,
          message: (w.message as string).trim(),
          timestamp:
            typeof w.timestamp === "string" || typeof w.timestamp === "number"
              ? w.timestamp
              : undefined,
        }))
    : [];

  const popupObj =
    entry.urgentPopup && typeof entry.urgentPopup === "object"
      ? (entry.urgentPopup as Record<string, unknown>)
      : null;

  const urgentPopup =
    popupObj &&
    typeof popupObj.id === "string" &&
    popupObj.id.trim() &&
    typeof popupObj.message === "string" &&
    popupObj.message.trim()
      ? {
          id: popupObj.id.trim(),
          title:
            typeof popupObj.title === "string" && popupObj.title.trim()
              ? popupObj.title.trim()
              : "Important Announcement",
          message: popupObj.message.trim(),
        }
      : null;

  const rawLimit = Number(entry.dailyMessageLimit);
  const dailyMessageLimit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.floor(rawLimit) : 0;

  return {
    appEnabled: entry.appEnabled !== false,
    maintenanceMode: entry.maintenanceMode === true,
    lockMessage: typeof entry.lockMessage === "string" ? entry.lockMessage.trim() : undefined,
    minRequiredVersion:
      typeof entry.minRequiredVersion === "string" ? entry.minRequiredVersion.trim() : undefined,
    forceUpdate: entry.forceUpdate === true,
    updateNotes: typeof entry.updateNotes === "string" ? entry.updateNotes.trim() : undefined,
    updateUrl:
      typeof entry.updateUrl === "string" && entry.updateUrl.trim()
        ? entry.updateUrl.trim()
        : BRAND.storeUrl,
    bannedUsers,
    userWarnings,
    features: {
      liveWeb: featuresObj.liveWeb !== false,
      voiceMode: featuresObj.voiceMode !== false,
      studyLab: featuresObj.studyLab !== false,
    },
    noticeBanner: typeof entry.noticeBanner === "string" ? entry.noticeBanner.trim() : "",
    urgentPopup,
    remoteSystemNote:
      typeof entry.remoteSystemNote === "string" ? entry.remoteSystemNote.trim() : "",
    dailyMessageLimit,
  };
}

/**
 * Fetches live owner controls from GitHub raw JSON with cache-busting timestamp.
 * Fails open safely (returns null) if offline, 404, or invalid JSON.
 */
export async function fetchRemoteAppControls(): Promise<RemoteAppControls | null> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return null;
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const url = `${REMOTE_CONTROLS_BASE_URL}?t=${Date.now()}`;
    const res = await fetch(url, {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    return parseControlsEntry(data);
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export function parseExpiryMs(expiresAt?: number | string | null): number | null {
  if (expiresAt === null || expiresAt === undefined || expiresAt === "") return null;
  if (typeof expiresAt === "number") {
    if (!Number.isFinite(expiresAt) || expiresAt <= 0) return null;
    // Handle unix seconds vs milliseconds cleanly
    return expiresAt < 1e12 ? expiresAt * 1000 : expiresAt;
  }
  const trimmed = expiresAt.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    const n = Number(trimmed);
    return n < 1e12 ? n * 1000 : n;
  }
  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export interface ActiveBanMatch {
  entry: BannedUserEntry;
  expiresAtMs: number | null;
}

export function findActiveBan(
  bannedUsers: BannedUserEntry[],
  identity: UserIdentity | null,
  nowMs: number = Date.now()
): ActiveBanMatch | null {
  if (!Array.isArray(bannedUsers) || bannedUsers.length === 0 || !identity) return null;

  const uid = identity.userId.trim().toLowerCase();
  const did = identity.deviceId.trim().toLowerCase();
  const uname = identity.userName.trim().toLowerCase();

  for (const entry of bannedUsers) {
    const expiryMs = parseExpiryMs(entry.expiresAt);
    if (expiryMs !== null && nowMs >= expiryMs) {
      continue; // Timer expired; ignore
    }

    const entryId = entry.id?.trim().toLowerCase() || "";
    const entryDevice = entry.deviceId?.trim().toLowerCase() || "";
    const entryName = entry.name?.trim().toLowerCase() || "";

    const matchById = Boolean(uid && (entryId === uid || entryDevice === uid));
    const matchByDevice = Boolean(did && (entryDevice === did || entryId === did));
    const matchByName = Boolean(uname && entryName && entryName === uname);

    if (matchById || matchByDevice || matchByName) {
      return { entry, expiresAtMs: expiryMs };
    }
  }

  return null;
}

export function findUnreadWarning(
  warnings: UserWarningEntry[],
  identity: UserIdentity | null,
  dismissedIds: string[]
): UserWarningEntry | null {
  if (!Array.isArray(warnings) || warnings.length === 0 || !identity) return null;

  const uid = identity.userId.trim().toLowerCase();
  const did = identity.deviceId.trim().toLowerCase();
  const dismissedSet = new Set(dismissedIds);

  for (const w of warnings) {
    if (!w.id || dismissedSet.has(w.id)) continue;
    const targetId = w.userId?.trim().toLowerCase() || "";
    const targetDevice = w.deviceId?.trim().toLowerCase() || "";
    if (
      (uid && (targetId === uid || targetDevice === uid)) ||
      (did && (targetDevice === did || targetId === did))
    ) {
      return w;
    }
  }

  return null;
}
