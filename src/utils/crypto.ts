import { VaultRecord, VipPassData } from "../types/havyn";

const STORAGE_KEYS = {
  encApiKey: "havyn_enc_apikey_v1",
  encVault: "havyn_enc_vault_v1",
  deviceSaltFallback: "havyn_device_seed_v1",
  vipPass: "havyn_vip_pass_v1",
  theme: "havyn_theme_v1",
  language: "havyn_lang_v1",
  persona: "havyn_persona_v1",
} as const;

const IDB_NAME = "havyn_keystore_v1";
const IDB_STORE = "keys";
const IDB_KEY_ID = "master_aes_gcm_key";

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function openKeyDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getOrCreateIdbKey(): Promise<CryptoKey | null> {
  if (typeof indexedDB === "undefined" || !crypto?.subtle) return null;
  try {
    const db = await openKeyDb();
    const existing = await new Promise<CryptoKey | undefined>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY_ID);
      req.onsuccess = () => resolve(req.result as CryptoKey | undefined);
      req.onerror = () => reject(req.error);
    });
    if (existing) {
      db.close();
      return existing;
    }

    // Generate a non-extractable AES-GCM 256-bit key stored strictly inside IndexedDB
    const created = await crypto.subtle.generateKey(
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const req = tx.objectStore(IDB_STORE).put(created, IDB_KEY_ID);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
    return created;
  } catch {
    return null;
  }
}

async function getDerivedFallbackKey(): Promise<CryptoKey> {
  let seedB64 = localStorage.getItem(STORAGE_KEYS.deviceSaltFallback);
  if (!seedB64) {
    const rand = crypto.getRandomValues(new Uint8Array(32));
    seedB64 = bytesToBase64(rand);
    localStorage.setItem(STORAGE_KEYS.deviceSaltFallback, seedB64);
  }
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    "raw",
    base64ToBytes(seedB64),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: enc.encode("havyn-ai-hasib-shikder-v1"),
      iterations: 100000,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

let cachedCryptoKey: { key: CryptoKey; mode: "idb" | "pbkdf2" } | null = null;

async function getMasterKey(): Promise<{ key: CryptoKey; mode: "idb" | "pbkdf2" }> {
  if (cachedCryptoKey) return cachedCryptoKey;
  const idbKey = await getOrCreateIdbKey();
  if (idbKey) {
    cachedCryptoKey = { key: idbKey, mode: "idb" };
    return cachedCryptoKey;
  }
  const fallback = await getDerivedFallbackKey();
  cachedCryptoKey = { key: fallback, mode: "pbkdf2" };
  return cachedCryptoKey;
}

interface EncryptedEnvelope {
  v: 1;
  m: "idb" | "pbkdf2";
  iv: string;
  ct: string;
}

export async function encryptString(plaintext: string): Promise<string> {
  const { key, mode } = await getMasterKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new TextEncoder().encode(plaintext);
  const cipherBuffer = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data);
  const env: EncryptedEnvelope = {
    v: 1,
    m: mode,
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
  return JSON.stringify(env);
}

export async function decryptString(serialized: string): Promise<string | null> {
  try {
    const env = JSON.parse(serialized) as EncryptedEnvelope;
    if (!env || env.v !== 1 || !env.iv || !env.ct) return null;
    const key =
      env.m === "idb"
        ? (await getOrCreateIdbKey()) ?? (await getDerivedFallbackKey())
        : await getDerivedFallbackKey();
    const iv = base64ToBytes(env.iv);
    const ct = base64ToBytes(env.ct);
    const plainBuffer = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
    return new TextDecoder().decode(plainBuffer);
  } catch {
    return null;
  }
}

// API key permanent encrypted storage
export async function saveEncryptedApiKey(rawKey: string): Promise<void> {
  const envelope = await encryptString(rawKey.trim());
  localStorage.setItem(STORAGE_KEYS.encApiKey, envelope);
}

export async function loadEncryptedApiKey(): Promise<string | null> {
  const raw = localStorage.getItem(STORAGE_KEYS.encApiKey);
  if (!raw) return null;
  return decryptString(raw);
}

export function clearEncryptedApiKey(): void {
  localStorage.removeItem(STORAGE_KEYS.encApiKey);
}

export function hasStoredApiKey(): boolean {
  return Boolean(localStorage.getItem(STORAGE_KEYS.encApiKey));
}

// Encrypted offline Saved Vault storage (strips oversized raw PDF/image base64 if storage quota tight)
export async function saveEncryptedVault(records: VaultRecord[]): Promise<void> {
  const write = async (list: VaultRecord[]) => {
    const envelope = await encryptString(JSON.stringify(list));
    localStorage.setItem(STORAGE_KEYS.encVault, envelope);
  };

  try {
    await write(records);
  } catch {
    // Quota fallback: keep thumbnail preview URLs & text, drop heavy raw binary base64 payloads
    const compact = records.map((rec) => ({
      ...rec,
      messages: rec.messages.map((m) => ({
        ...m,
        attachments: m.attachments?.map((a) => ({
          ...a,
          data: a.data.length > 8000 ? "" : a.data,
        })),
      })),
    }));
    try {
      await write(compact);
    } catch {
      // Keep latest 40 records if still over localStorage quota
      await write(compact.slice(0, 40));
    }
  }
}

export async function loadEncryptedVault(): Promise<VaultRecord[]> {
  const raw = localStorage.getItem(STORAGE_KEYS.encVault);
  if (!raw) return [];
  const plain = await decryptString(raw);
  if (!plain) return [];
  try {
    const parsed = JSON.parse(plain);
    return Array.isArray(parsed) ? (parsed as VaultRecord[]) : [];
  } catch {
    return [];
  }
}

export function clearEncryptedVault(): void {
  localStorage.removeItem(STORAGE_KEYS.encVault);
}

// VIP Welcome Pass one-time flag & unique ID generator
export function generateMemberPassId(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  const suffix = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `HVN-${suffix}`;
}

export function loadVipPass(): VipPassData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.vipPass);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as VipPassData;
    if (!parsed?.memberId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveVipPass(pass: VipPassData): void {
  localStorage.setItem(STORAGE_KEYS.vipPass, JSON.stringify(pass));
}

// UI preference helpers
export function loadPref<T extends string>(key: keyof typeof STORAGE_KEYS, fallback: T): T {
  const val = localStorage.getItem(STORAGE_KEYS[key]);
  return (val as T) || fallback;
}

export function savePref(key: keyof typeof STORAGE_KEYS, value: string): void {
  localStorage.setItem(STORAGE_KEYS[key], value);
}
