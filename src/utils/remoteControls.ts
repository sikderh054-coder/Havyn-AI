import {
  APP_ID,
  BRAND,
  BannedUserEntry,
  FIREBASE_RTDB_BASE_URL,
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
  appUpdate: null,
  remoteSystemNote: "",
  dailyMessageLimit: 0,
};

function normalizeBannedEntry(raw: unknown, fallbackKey?: string): BannedUserEntry | null {
  if (raw === true && fallbackKey) {
    return {
      id: fallbackKey.trim(),
      deviceId: fallbackKey.trim(),
      keyHash: fallbackKey.trim(),
      permanent: true,
    };
  }
  if (!raw || typeof raw !== "object") return null;
  const u = raw as Record<string, unknown>;
  const keyStr = fallbackKey?.trim();
  const id =
    typeof u.id === "string"
      ? u.id.trim()
      : typeof u.userId === "string"
      ? u.userId.trim()
      : typeof u.targetId === "string"
      ? u.targetId.trim()
      : keyStr;
  const userId = typeof u.userId === "string" ? u.userId.trim() : undefined;
  const targetId = typeof u.targetId === "string" ? u.targetId.trim() : undefined;
  const deviceId = typeof u.deviceId === "string" ? u.deviceId.trim() : undefined;
  const keyHash = typeof u.keyHash === "string" ? u.keyHash.trim() : undefined;
  const name = typeof u.name === "string" ? u.name.trim() : typeof u.userName === "string" ? u.userName.trim() : undefined;
  const reason = typeof u.reason === "string" ? u.reason.trim() : undefined;
  const permanent = u.permanent === true;
  const expiresAt =
    typeof u.expiresAt === "number" || typeof u.expiresAt === "string" ? u.expiresAt : null;

  if (!id && !userId && !targetId && !deviceId && !keyHash && !name) return null;

  return {
    id,
    userId,
    targetId,
    deviceId,
    keyHash,
    name,
    reason,
    permanent,
    expiresAt,
  };
}

function parseBannedUsers(rawBanned: unknown): BannedUserEntry[] {
  const result: BannedUserEntry[] = [];
  if (Array.isArray(rawBanned)) {
    for (const item of rawBanned) {
      if (typeof item === "string" && item.trim()) {
        const val = item.trim();
        result.push({ id: val, deviceId: val, keyHash: val, permanent: true });
      } else {
        const parsed = normalizeBannedEntry(item);
        if (parsed) result.push(parsed);
      }
    }
  } else if (rawBanned && typeof rawBanned === "object") {
    for (const [key, val] of Object.entries(rawBanned as Record<string, unknown>)) {
      if (val === false || val === null || val === undefined) continue;
      const parsed = normalizeBannedEntry(val, key);
      if (parsed) result.push(parsed);
    }
  }
  return result;
}

function parseUserWarnings(rawWarnings: unknown): UserWarningEntry[] {
  const result: UserWarningEntry[] = [];
  const pushItem = (w: unknown, fallbackId?: string) => {
    if (!w || typeof w !== "object") return;
    const obj = w as Record<string, unknown>;
    const msg =
      typeof obj.message === "string"
        ? obj.message.trim()
        : typeof obj.text === "string"
        ? obj.text.trim()
        : "";
    if (!msg) return;
    const title =
      typeof obj.title === "string" && obj.title.trim() ? obj.title.trim() : "Important Notice";
    const id =
      typeof obj.id === "string" && obj.id.trim()
        ? obj.id.trim()
        : fallbackId?.trim() || `warn_${msg.slice(0, 16)}`;
    result.push({
      id,
      title,
      userId: typeof obj.userId === "string" ? obj.userId.trim() : undefined,
      targetId:
        typeof obj.targetId === "string"
          ? obj.targetId.trim()
          : !obj.userId && fallbackId
          ? fallbackId.trim()
          : undefined,
      deviceId: typeof obj.deviceId === "string" ? obj.deviceId.trim() : undefined,
      keyHash: typeof obj.keyHash === "string" ? obj.keyHash.trim() : undefined,
      message: msg,
      timestamp:
        typeof obj.timestamp === "string" || typeof obj.timestamp === "number"
          ? obj.timestamp
          : undefined,
    });
  };

  if (Array.isArray(rawWarnings)) {
    for (const item of rawWarnings) pushItem(item);
  } else if (rawWarnings && typeof rawWarnings === "object") {
    for (const [key, val] of Object.entries(rawWarnings as Record<string, unknown>)) {
      pushItem(val, key);
    }
  }
  return result;
}

function parseNoticeBanner(entry: Record<string, unknown>): string {
  const candidates = [entry.noticeBanner, entry.banner];
  for (const cand of candidates) {
    if (typeof cand === "string" && cand.trim()) {
      return cand.trim();
    }
    if (cand && typeof cand === "object") {
      const obj = cand as Record<string, unknown>;
      if (obj.enabled === true) {
        const text =
          typeof obj.text === "string"
            ? obj.text.trim()
            : typeof obj.message === "string"
            ? obj.message.trim()
            : "";
        if (text) return text;
      }
      if (obj.enabled === false) {
        return "";
      }
    }
  }
  return "";
}

function parseControlsEntry(raw: unknown): RemoteAppControls | null {
  if (!raw || typeof raw !== "object") return null;
  const controls = raw as Record<string, unknown>;
  const appsObj =
    controls.apps && typeof controls.apps === "object"
      ? (controls.apps as Record<string, unknown>)
      : undefined;
  const appCfgCandidate = appsObj?.[APP_ID] || controls[APP_ID] || controls;
  const entry =
    appCfgCandidate && typeof appCfgCandidate === "object"
      ? (appCfgCandidate as Record<string, unknown>)
      : null;

  if (!entry) return null;

  const featuresObj =
    entry.features && typeof entry.features === "object"
      ? (entry.features as Record<string, unknown>)
      : {};

  const bannedUsers = [
    ...parseBannedUsers(entry.bans),
    ...parseBannedUsers(entry.bannedUsers),
  ];
  const userWarnings = [
    ...parseUserWarnings(entry.popups),
    ...parseUserWarnings(entry.userWarnings),
  ];

  // Also include single directWarning object if Admin Panel uses it
  if (entry.directWarning && typeof entry.directWarning === "object") {
    const extra = parseUserWarnings([entry.directWarning]);
    userWarnings.push(...extra);
  }

  const popupObj =
    entry.urgentPopup && typeof entry.urgentPopup === "object"
      ? (entry.urgentPopup as Record<string, unknown>)
      : null;

  const urgentPopup =
    popupObj &&
    popupObj.enabled !== false &&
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

  const maintenanceMessage =
    typeof entry.maintenanceMessage === "string" && entry.maintenanceMessage.trim()
      ? entry.maintenanceMessage.trim()
      : typeof entry.lockMessage === "string" && entry.lockMessage.trim()
      ? entry.lockMessage.trim()
      : undefined;

  const appUpdateRaw =
    entry.appUpdate && typeof entry.appUpdate === "object"
      ? (entry.appUpdate as Record<string, unknown>)
      : null;

  const latestVersion =
    appUpdateRaw && typeof appUpdateRaw.latestVersion === "string"
      ? appUpdateRaw.latestVersion.trim()
      : "";

  const appUpdate = latestVersion
    ? {
        latestVersion,
        downloadUrl:
          appUpdateRaw && typeof appUpdateRaw.downloadUrl === "string" && appUpdateRaw.downloadUrl.trim()
            ? appUpdateRaw.downloadUrl.trim()
            : BRAND.storeUrl,
        releaseNotes:
          appUpdateRaw && typeof appUpdateRaw.releaseNotes === "string" && appUpdateRaw.releaseNotes.trim()
            ? appUpdateRaw.releaseNotes.trim()
            : undefined,
        forceUpdate: Boolean(appUpdateRaw && appUpdateRaw.forceUpdate === true),
      }
    : null;

  return {
    appEnabled: entry.appEnabled !== false,
    maintenanceMode: entry.maintenanceMode === true,
    lockMessage: maintenanceMessage,
    maintenanceMessage,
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
    noticeBanner: parseNoticeBanner(entry),
    urgentPopup,
    appUpdate,
    remoteSystemNote:
      typeof entry.remoteSystemNote === "string" ? entry.remoteSystemNote.trim() : "",
    dailyMessageLimit,
  };
}

/**
 * Fetches live owner controls directly from Firebase Realtime Database
 * with cache: "no-store" for instant zero-cache execution.
 * Falls back to GitHub app-controls.json only if Firebase returns null or is unreachable.
 */
export async function fetchRemoteAppControls(): Promise<RemoteAppControls | null> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return null;
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  try {
    try {
      const fbUrl = `${FIREBASE_RTDB_BASE_URL}/controls/${APP_ID}.json`;
      const fbRes = await fetch(fbUrl, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (fbRes.ok) {
        const fbData: unknown = await fbRes.json();
        if (fbData !== null && fbData !== undefined) {
          const parsedFb = parseControlsEntry(fbData);
          if (parsedFb) return parsedFb;
        }
      }
    } catch (err) {
      if (controller.signal.aborted) return null;
      // Fall back to app-controls.json if Firebase request fails
      void err;
    }

    const fallbackUrl = `${REMOTE_CONTROLS_BASE_URL}?t=${Date.now()}`;
    const ghRes = await fetch(fallbackUrl, {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!ghRes.ok) return null;
    const ghData: unknown = await ghRes.json();
    return parseControlsEntry(ghData);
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
  nowMs: number = Date.now(),
  currentKeyHash?: string
): ActiveBanMatch | null {
  if (!Array.isArray(bannedUsers) || bannedUsers.length === 0 || !identity) return null;

  const uid = identity.userId.trim().toLowerCase();
  const did = identity.deviceId.trim().toLowerCase();
  const uname = identity.userName.trim().toLowerCase();
  const khash = currentKeyHash?.trim().toLowerCase() || "";

  for (const entry of bannedUsers) {
    const isPermanent = entry.permanent === true;
    const expiryMs = isPermanent ? null : parseExpiryMs(entry.expiresAt);
    if (!isPermanent && expiryMs !== null && nowMs >= expiryMs) {
      continue; // Timer expired; ignore
    }

    const entryIds = [entry.id, entry.userId, entry.targetId, entry.deviceId, entry.keyHash]
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .map((v) => v.trim().toLowerCase());
    const entryName = entry.name?.trim().toLowerCase() || "";

    const matchById = Boolean(uid && entryIds.includes(uid));
    const matchByDevice = Boolean(did && entryIds.includes(did));
    const matchByKeyHash = Boolean(khash && entryIds.includes(khash));
    const matchByName = Boolean(uname && entryName && entryName === uname);

    if (matchById || matchByDevice || matchByKeyHash || matchByName) {
      return { entry, expiresAtMs: expiryMs };
    }
  }

  return null;
}

export function findUnreadWarning(
  warnings: UserWarningEntry[],
  identity: UserIdentity | null,
  dismissedIds: string[],
  currentKeyHash?: string
): UserWarningEntry | null {
  if (!Array.isArray(warnings) || warnings.length === 0 || !identity) return null;

  const uid = identity.userId.trim().toLowerCase();
  const did = identity.deviceId.trim().toLowerCase();
  const khash = currentKeyHash?.trim().toLowerCase() || "";
  const dismissedSet = new Set(dismissedIds);

  for (const w of warnings) {
    if (!w.id || dismissedSet.has(w.id)) continue;
    const targets = [w.userId, w.targetId, w.deviceId, w.keyHash]
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .map((v) => v.trim().toLowerCase());
    if (
      (uid && targets.includes(uid)) ||
      (did && targets.includes(did)) ||
      (khash && targets.includes(khash))
    ) {
      return w;
    }
  }

  return null;
}
