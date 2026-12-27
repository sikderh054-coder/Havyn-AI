export type Language = "en" | "bn";
export type Theme = "dark" | "light";
export type AppTab = "chat" | "study" | "vault";
export type Persona = "friendly" | "tutor" | "coder";
export type RouteTier = "standard" | "vision" | "web" | "turbo";

export const APP_ID = "havyn-ai" as const;
export const CURRENT_APP_VERSION = "2.1" as const;
export const APP_VERSION = CURRENT_APP_VERSION;
export const REMOTE_CONTROLS_BASE_URL =
  "https://raw.githubusercontent.com/sikderh054-coder/Havyn-Store/main/public/app-controls.json" as const;
export const FIREBASE_RTDB_BASE_URL =
  "https://havyn-db-default-rtdb.firebaseio.com" as const;

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  data: string; // base64 without data: prefix
  previewUrl?: string; // lightweight data URL for image thumbnail display
}

export interface Citation {
  url: string;
  title?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: number;
  attachments?: Attachment[];
  citations?: Citation[];
  route?: RouteTier;
  persona?: Persona;
  liveWeb?: boolean;
  error?: boolean;
}

export interface VaultRecord {
  id: string;
  kind: "chat" | "study";
  title: string;
  updatedAt: number;
  createdAt: number;
  persona: Persona;
  messages: ChatMessage[];
  subjectHint?: string;
}

export interface VipPassData {
  memberId: string; // e.g. HVN-8F4K
  deviceId?: string; // e.g. DEV-A3F9
  userName?: string;
  issuedAt: number;
  seen: boolean;
  registered?: boolean;
}

export interface UserIdentity {
  userName: string;
  userId: string; // HVN-XXXX
  deviceId: string; // DEV-XXXX
}

export interface BannedUserEntry {
  id?: string;
  userId?: string;
  targetId?: string;
  deviceId?: string;
  keyHash?: string;
  name?: string;
  reason?: string;
  permanent?: boolean;
  expiresAt?: number | string | null;
}

export interface UserWarningEntry {
  id: string;
  title?: string;
  userId?: string;
  targetId?: string;
  deviceId?: string;
  keyHash?: string;
  message: string;
  timestamp?: string | number;
}

export interface RemoteFeatures {
  liveWeb: boolean;
  voiceMode: boolean;
  studyLab: boolean;
}

export interface UrgentPopup {
  id: string;
  title: string;
  message: string;
}

export interface AppUpdateInfo {
  latestVersion: string;
  downloadUrl: string;
  releaseNotes?: string;
  forceUpdate?: boolean;
}

export interface RemoteAppControls {
  appEnabled: boolean;
  maintenanceMode: boolean;
  lockMessage?: string;
  maintenanceMessage?: string;
  minRequiredVersion?: string;
  forceUpdate: boolean;
  updateNotes?: string;
  updateUrl: string;
  bannedUsers: BannedUserEntry[];
  userWarnings: UserWarningEntry[];
  features: RemoteFeatures;
  noticeBanner?: string;
  urgentPopup?: UrgentPopup | null;
  appUpdate?: AppUpdateInfo | null;
  remoteSystemNote?: string;
  dailyMessageLimit: number;
}

export const BRAND = {
  name: "Havyn AI",
  ecosystem: "Havyn Ecosystem",
  creatorEn: "Hasib Shikder",
  creatorBn: "হাসিব শিকদার",
  instagramHandle: "@aura_of_wine_",
  instagramUrl: "https://www.instagram.com/aura_of_wine_/",
  storeUrl: "https://sikderh054-coder.github.io/Havyn-Store/",
  apiKeyPortalUrl: "https://aistudio.google.com/apikey",
  ambientImage: "/src/assets/images/havyn_ambient_obsidian_1798289695310.jpg",
  vipFoilImage: "/src/assets/images/havyn_vip_foil_1798289696183.jpg",
} as const;
