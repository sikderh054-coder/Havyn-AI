import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import {
  Archive,
  BookOpen,
  Languages,
  MessageSquare,
  Moon,
  Plus,
  Settings,
  Sun,
  Timer,
} from "lucide-react";
import {
  APP_VERSION,
  AppTab,
  Attachment,
  BRAND,
  ChatMessage,
  Language,
  Persona,
  RemoteAppControls,
  RouteTier,
  Theme,
  UserIdentity,
  VaultRecord,
  VipPassData,
} from "./types/havyn";
import {
  clearEncryptedApiKey,
  clearEncryptedVault,
  generateMemberPassId,
  loadEncryptedApiKey,
  loadEncryptedVault,
  loadPref,
  loadVipPass,
  saveEncryptedApiKey,
  saveEncryptedVault,
  savePref,
  saveVipPass,
} from "./utils/crypto";
import {
  addDismissedPopupId,
  addDismissedWarningId,
  compareVersions,
  getDailyMessageCount,
  hashApiKey,
  incrementDailyMessageCount,
  loadDismissedBanner,
  loadDismissedPopupIds,
  loadDismissedWarningIds,
  loadOrCreateDeviceId,
  loadUserIdentity,
  lookupReturningUser,
  registerUserToCommandCenter,
  resolveAndPersistDeviceId,
  saveDismissedBanner,
  saveUserIdentity,
} from "./utils/device";
import {
  DEFAULT_REMOTE_CONTROLS,
  fetchRemoteAppControls,
  findActiveBan,
  findUnreadWarning,
} from "./utils/remoteControls";
import { getStrings } from "./utils/i18n";
import { requestHavynChat } from "./utils/api";
import { AmbientBackdrop } from "./components/AmbientBackdrop";
import { HavynLogoMark } from "./components/HavynLogo";
import { ActivationScreen } from "./components/ActivationScreen";
import { VipWelcomePass } from "./components/VipWelcomePass";
import { BrandModal } from "./components/BrandModal";
import { SettingsModal } from "./components/SettingsModal";
import { ShareCardModal } from "./components/ShareCardModal";
import { VoiceOrbModal } from "./components/VoiceOrbModal";
import { ChatView } from "./components/ChatView";
import { StudyLabView } from "./components/StudyLabView";
import { VaultView } from "./components/VaultView";
import {
  AccountSuspendedOverlay,
  AppLockOverlay,
  DirectWarningModal,
  ForceUpdateOverlay,
  LiveNoticeBanner,
  UrgentBroadcastModal,
} from "./components/CommandCenterOverlays";

function makeTitleFromText(text: string, fallback: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return fallback;
  return cleaned.length > 56 ? `${cleaned.slice(0, 56)}…` : cleaned;
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [vipPass, setVipPass] = useState<VipPassData | null>(null);
  const [deviceId, setDeviceId] = useState<string>(() => loadOrCreateDeviceId());
  const [userIdentity, setUserIdentity] = useState<UserIdentity | null>(() => loadUserIdentity());
  const [currentKeyHash, setCurrentKeyHash] = useState<string>("");
  const [showVipModal, setShowVipModal] = useState(false);

  const [theme, setTheme] = useState<Theme>(() => loadPref<Theme>("theme", "dark"));
  const [language, setLanguage] = useState<Language>(() => loadPref<Language>("language", "en"));
  const [persona, setPersona] = useState<Persona>(() => loadPref<Persona>("persona", "friendly"));
  const [activeTab, setActiveTab] = useState<AppTab>("chat");
  const [liveWeb, setLiveWeb] = useState(false);

  // Remote Command Center state
  const [controls, setControls] = useState<RemoteAppControls>(DEFAULT_REMOTE_CONTROLS);
  const [retryingControls, setRetryingControls] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [dismissedWarnings, setDismissedWarnings] = useState<string[]>(() =>
    loadDismissedWarningIds()
  );
  const [dismissedPopups, setDismissedPopups] = useState<string[]>(() => loadDismissedPopupIds());
  const [dismissedBanner, setDismissedBanner] = useState<string>(() => loadDismissedBanner());
  const [dailyUsed, setDailyUsed] = useState<number>(() => getDailyMessageCount());

  // Encrypted Vault records
  const [vault, setVault] = useState<VaultRecord[]>([]);

  // Active Pro Chat session
  const [chatId, setChatId] = useState<string>(() => `chat_${Date.now()}`);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  // Active Study Lab session
  const [studyId, setStudyId] = useState<string>(() => `study_${Date.now()}`);
  const [studyMessages, setStudyMessages] = useState<ChatMessage[]>([]);
  const [studyAttachments, setStudyAttachments] = useState<Attachment[]>([]);

  // Streaming & rate-limit state
  const [isStreaming, setIsStreaming] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const revealTimerRef = useRef<number | null>(null);
  const activeRevealFinishRef = useRef<(() => void) | null>(null);
  const lastHeartbeatAtRef = useRef<number>(0);

  // Modals
  const [brandOpen, setBrandOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [shareState, setShareState] = useState<{ open: boolean; question: string; answer: string }>({
    open: false,
    question: "",
    answer: "",
  });

  const t = getStrings(language);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    savePref("theme", theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", theme === "dark" ? "#0C101D" : "#F2F4F8");
  }, [theme]);

  useEffect(() => {
    savePref("language", language);
  }, [language]);

  useEffect(() => {
    savePref("persona", persona);
  }, [persona]);

  // Countdown timer for momentary per-minute rate limits
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setTimeout(() => {
      setCooldownSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

  // Configure native Android/iOS status bar so it never overlaps the header
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
    StatusBar.setBackgroundColor({ color: "#090A0F" }).catch(() => {});
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  }, []);

  // Initial encrypted boot load (Key + Vault + VIP flag + Native Device ID + Identity)
  useEffect(() => {
    let active = true;
    (async () => {
      const [storedKey, storedVault, resolvedDeviceId] = await Promise.all([
        loadEncryptedApiKey(),
        loadEncryptedVault(),
        resolveAndPersistDeviceId(),
      ]);
      const storedPass = loadVipPass();
      const storedIdentity = loadUserIdentity();
      if (!active) return;
      setDeviceId(resolvedDeviceId);
      setApiKey(storedKey);
      setVault(storedVault);

      const syncedPass =
        storedPass && storedPass.deviceId !== resolvedDeviceId
          ? { ...storedPass, deviceId: resolvedDeviceId }
          : storedPass;
      if (syncedPass && syncedPass !== storedPass) {
        saveVipPass(syncedPass);
      }
      setVipPass(syncedPass);

      if (storedIdentity && (storedIdentity.userId || storedIdentity.userName)) {
        setUserIdentity({ ...storedIdentity, deviceId: resolvedDeviceId });
      } else if (syncedPass) {
        setUserIdentity({
          userName: syncedPass.userName || "",
          userId: syncedPass.memberId,
          deviceId: resolvedDeviceId,
        });
      }

      const isProfileMissing =
        !syncedPass?.registered ||
        !(storedIdentity?.userName || syncedPass?.userName) ||
        !(storedIdentity?.userId || syncedPass?.memberId);

      if (storedKey && isProfileMissing) {
        const returning = await lookupReturningUser({
          apiKey: storedKey,
          deviceId: resolvedDeviceId,
        });
        if (!active) return;
        if (returning) {
          const restoredPass: VipPassData = {
            memberId: returning.id,
            deviceId: resolvedDeviceId,
            userName: returning.name,
            issuedAt: syncedPass?.issuedAt || Date.now(),
            seen: true,
            registered: true,
          };
          saveVipPass(restoredPass);
          setVipPass(restoredPass);
          const restoredIdentity: UserIdentity = {
            userName: returning.name,
            userId: returning.id,
            deviceId: resolvedDeviceId,
          };
          saveUserIdentity(restoredIdentity);
          setUserIdentity(restoredIdentity);
          setShowVipModal(false);
          setBooting(false);
          return;
        }
      }

      if (storedKey && syncedPass && (!syncedPass.seen || !syncedPass.registered)) {
        setShowVipModal(true);
      }
      setBooting(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Derive irreversible SHA-256 keyHash whenever apiKey updates (for key-based bans & heartbeats)
  useEffect(() => {
    let active = true;
    if (!apiKey?.trim()) {
      setCurrentKeyHash("");
      return;
    }
    void hashApiKey(apiKey).then((h) => {
      if (active) setCurrentKeyHash(h);
    });
    return () => {
      active = false;
    };
  }, [apiKey]);

  // Instant Remote Command Center sync (on launch, on resume/focus, and every 3s)
  const syncInFlightRef = useRef(false);
  const syncControlsNow = useCallback(async (showSpinner = false) => {
    if (syncInFlightRef.current && !showSpinner) return;
    syncInFlightRef.current = true;
    if (showSpinner) setRetryingControls(true);
    try {
      const next = await fetchRemoteAppControls();
      if (next) {
        setControls(next);
        setNowMs(Date.now());
        setDailyUsed(getDailyMessageCount());
      }
    } finally {
      syncInFlightRef.current = false;
      if (showSpinner) setRetryingControls(false);
    }
  }, []);

  useEffect(() => {
    void syncControlsNow(false);

    const intervalId = window.setInterval(() => {
      void syncControlsNow(false);
    }, 3000);

    const handleFocus = () => {
      void syncControlsNow(false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void syncControlsNow(false);
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [syncControlsNow]);

  // Derive active ban, warning, urgent popup, force update, and global lock
  const effectiveIdentity: UserIdentity = useMemo(
    () => ({
      userName: userIdentity?.userName || vipPass?.userName || "",
      userId: userIdentity?.userId || vipPass?.memberId || "",
      deviceId,
    }),
    [deviceId, userIdentity, vipPass]
  );

  // Always-on user heartbeat to Firebase Realtime Database (on launch, on resume/focus, and every 10 minutes)
  useEffect(() => {
    if (!apiKey || !vipPass?.registered || !effectiveIdentity.userId || !effectiveIdentity.userName) {
      return;
    }

    const sendHeartbeat = (force = false) => {
      const now = Date.now();
      if (!force && now - lastHeartbeatAtRef.current < 30000) return;
      lastHeartbeatAtRef.current = now;
      void registerUserToCommandCenter({
        name: effectiveIdentity.userName,
        id: effectiveIdentity.userId,
        deviceId: effectiveIdentity.deviceId,
        apiKey,
      });
    };

    // Immediate heartbeat on app launch or right after onboarding/VIP Pass completion
    sendHeartbeat(false);

    const heartbeatInterval = window.setInterval(() => {
      sendHeartbeat(true);
    }, 600000); // 10 minutes

    const handleResume = () => {
      if (document.visibilityState === "visible") {
        sendHeartbeat(false);
      }
    };
    const handleFocus = () => {
      sendHeartbeat(false);
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleResume);

    return () => {
      window.clearInterval(heartbeatInterval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleResume);
    };
  }, [apiKey, effectiveIdentity.deviceId, effectiveIdentity.userId, effectiveIdentity.userName, vipPass?.registered]);

  const activeBan = useMemo(
    () => findActiveBan(controls.bannedUsers, effectiveIdentity, nowMs, currentKeyHash),
    [controls.bannedUsers, currentKeyHash, effectiveIdentity, nowMs]
  );

  // Live 1-second tick whenever an active timed ban is present so countdown auto-unlocks at 00:00
  useEffect(() => {
    if (!activeBan || activeBan.expiresAtMs === null) return;
    const tick = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(tick);
  }, [activeBan]);

  const unreadWarning = useMemo(
    () => findUnreadWarning(controls.userWarnings, effectiveIdentity, dismissedWarnings, currentKeyHash),
    [controls.userWarnings, currentKeyHash, dismissedWarnings, effectiveIdentity]
  );

  const activeUrgentPopup = useMemo(() => {
    const p = controls.urgentPopup;
    if (!p || dismissedPopups.includes(p.id)) return null;
    return p;
  }, [controls.urgentPopup, dismissedPopups]);

  const showNoticeBanner =
    Boolean(controls.noticeBanner) && controls.noticeBanner !== dismissedBanner;

  const isForceUpdateRequired =
    controls.forceUpdate ||
    Boolean(
      controls.minRequiredVersion && compareVersions(APP_VERSION, controls.minRequiredVersion) < 0
    );

  const appLockMode: "disabled" | "maintenance" | null =
    !controls.appEnabled || controls.maintenanceMode ? "maintenance" : null;

  // Enforce dynamic feature flags immediately
  useEffect(() => {
    if (!controls.features.liveWeb && liveWeb) {
      setLiveWeb(false);
    }
    if (!controls.features.voiceMode && voiceOpen) {
      setVoiceOpen(false);
    }
    if (!controls.features.studyLab && activeTab === "study") {
      setActiveTab("chat");
    }
  }, [activeTab, controls.features.liveWeb, controls.features.studyLab, controls.features.voiceMode, liveWeb, voiceOpen]);

  const persistVaultRecord = useCallback((record: VaultRecord) => {
    setVault((prev) => {
      const filtered = prev.filter((item) => item.id !== record.id);
      const next = [record, ...filtered].slice(0, 120);
      void saveEncryptedVault(next);
      return next;
    });
  }, []);

  // First-time activation handler with smart returning-user auto-restore
  const handleActivated = async (rawKey: string) => {
    await saveEncryptedApiKey(rawKey);
    const existingPass = loadVipPass();

    if (existingPass && existingPass.seen && existingPass.registered) {
      setVipPass(existingPass);
      setApiKey(rawKey);
      return;
    }

    // Check registry for returning user matching hashed API key or permanent hardware deviceId
    const returning = await lookupReturningUser({ apiKey: rawKey, deviceId });
    if (returning) {
      const restoredPass: VipPassData = {
        memberId: returning.id,
        deviceId,
        userName: returning.name,
        issuedAt: existingPass?.issuedAt || Date.now(),
        seen: true,
        registered: true,
      };
      saveVipPass(restoredPass);
      setVipPass(restoredPass);

      const restoredIdentity: UserIdentity = {
        userName: returning.name,
        userId: returning.id,
        deviceId,
      };
      saveUserIdentity(restoredIdentity);
      setUserIdentity(restoredIdentity);
      setShowVipModal(false);
      setApiKey(rawKey);
      return;
    }

    setApiKey(rawKey);
    if (!existingPass) {
      const freshId = generateMemberPassId();
      const freshPass: VipPassData = {
        memberId: freshId,
        deviceId,
        issuedAt: Date.now(),
        seen: false,
        registered: false,
      };
      saveVipPass(freshPass);
      setVipPass(freshPass);
      setUserIdentity({ userName: "", userId: freshId, deviceId });
      setShowVipModal(true);
    } else if (!existingPass.seen || !existingPass.registered) {
      setVipPass(existingPass);
      setShowVipModal(true);
    }
  };

  // VIP Welcome Pass enter & silent Command Center registration
  const handleEnterFromVip = (enteredName: string) => {
    const cleanName = enteredName.trim() || vipPass?.userName || "Havyn Member";
    const userId = vipPass?.memberId || userIdentity?.userId || generateMemberPassId();
    const shouldRegister = !vipPass?.registered || vipPass?.userName !== cleanName;

    const updatedPass: VipPassData = {
      memberId: userId,
      deviceId,
      userName: cleanName,
      issuedAt: vipPass?.issuedAt || Date.now(),
      seen: true,
      registered: true,
    };

    saveVipPass(updatedPass);
    setVipPass(updatedPass);

    const identity: UserIdentity = { userName: cleanName, userId, deviceId };
    saveUserIdentity(identity);
    setUserIdentity(identity);

    if (shouldRegister) {
      lastHeartbeatAtRef.current = Date.now();
      void registerUserToCommandCenter({
        name: cleanName,
        id: userId,
        deviceId,
        apiKey: apiKey || undefined,
      });
    }

    setShowVipModal(false);
  };

  const handleReplaceKey = async (newKey: string) => {
    await saveEncryptedApiKey(newKey);
    setApiKey(newKey);
  };

  const handleRemoveKey = () => {
    abortRef.current?.abort();
    clearEncryptedApiKey();
    setApiKey(null);
    setSettingsOpen(false);
  };

  const clearRevealTimer = useCallback(() => {
    if (revealTimerRef.current !== null) {
      window.clearInterval(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  }, []);

  const handleStopStreaming = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (activeRevealFinishRef.current) {
      const finish = activeRevealFinishRef.current;
      activeRevealFinishRef.current = null;
      clearRevealTimer();
      finish();
    } else {
      clearRevealTimer();
      setIsStreaming(false);
    }
  };

  useEffect(() => {
    return () => {
      clearRevealTimer();
      abortRef.current?.abort();
    };
  }, [clearRevealTimer]);

  const runStreamTurn = useCallback(
    async (opts: {
      mode: "chat" | "study";
      sessionId: string;
      history: ChatMessage[];
      activePersona: Persona;
      useLiveWeb: boolean;
    }) => {
      if (!apiKey) return;

      const applyMessages = (updater: (prev: ChatMessage[]) => ChatMessage[]) => {
        if (opts.mode === "chat") {
          setChatMessages(updater);
        } else {
          setStudyMessages(updater);
        }
      };

      const assistantId = `msg_a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const effectiveLiveWeb = controls.features.liveWeb ? opts.useLiveWeb : false;
      const initialRoute: RouteTier = effectiveLiveWeb
        ? "web"
        : opts.mode === "study"
        ? "vision"
        : "standard";

      // Enforce remote daily message cap (> 0)
      const currentCount = getDailyMessageCount();
      if (controls.dailyMessageLimit > 0 && currentCount >= controls.dailyMessageLimit) {
        const limitMsg =
          language === "bn"
            ? `আজকের দৈনিক মেসেজ সীমা (${currentCount}/${controls.dailyMessageLimit}) পূর্ণ হয়েছে। আগামীকাল আবার চেষ্টা করুন।`
            : `Your daily message limit (${currentCount}/${controls.dailyMessageLimit}) has been reached. Please try again tomorrow.`;
        applyMessages(() => [
          ...opts.history,
          {
            id: assistantId,
            role: "assistant",
            text: limitMsg,
            createdAt: Date.now(),
            persona: opts.activePersona,
            liveWeb: effectiveLiveWeb,
            route: initialRoute,
            error: true,
          },
        ]);
        return;
      }

      abortRef.current?.abort();
      clearRevealTimer();
      activeRevealFinishRef.current = null;

      const controller = new AbortController();
      abortRef.current = controller;

      const placeholder: ChatMessage = {
        id: assistantId,
        role: "assistant",
        text: "",
        createdAt: Date.now(),
        persona: opts.activePersona,
        liveWeb: effectiveLiveWeb,
        route: initialRoute,
      };

      applyMessages(() => [...opts.history, placeholder]);
      setIsStreaming(true);

      const result = await requestHavynChat({
        apiKey,
        messages: opts.history,
        persona: opts.activePersona,
        mode: opts.mode,
        liveWeb: effectiveLiveWeb,
        language,
        remoteSystemNote: controls.remoteSystemNote,
        signal: controller.signal,
      });

      if (controller.signal.aborted) {
        setIsStreaming(false);
        return;
      }

      if (!result.ok) {
        if (result.code === "aborted") {
          setIsStreaming(false);
          return;
        }
        if (result.code === "rate_limit" && result.retryAfterSeconds) {
          setCooldownSeconds(result.retryAfterSeconds);
        }
        const errorMsg: ChatMessage = {
          ...placeholder,
          text:
            result.message ||
            "An unexpected error occurred while contacting Neural Core. Please try again.",
          error: true,
        };
        applyMessages(() => [...opts.history, errorMsg]);
        setIsStreaming(false);
        return;
      }

      // Increment daily outgoing message counter upon successful turn
      setDailyUsed(incrementDailyMessageCount());

      const fullText = result.text;
      const finalMsg: ChatMessage = {
        ...placeholder,
        text: fullText,
        citations: result.citations,
        route: result.route,
      };

      // Immediately persist full response to encrypted Saved Vault so nothing is ever lost
      const finalList = [...opts.history, finalMsg];
      const firstUser = finalList.find((m) => m.role === "user");
      const fallbackTitle = opts.mode === "study" ? t.tabStudy : t.tabChat;
      persistVaultRecord({
        id: opts.sessionId,
        kind: opts.mode,
        title: makeTitleFromText(
          firstUser?.text || firstUser?.attachments?.[0]?.name || "",
          fallbackTitle
        ),
        createdAt: firstUser?.createdAt || Date.now(),
        updatedAt: Date.now(),
        persona: opts.activePersona,
        messages: finalList,
      });

      // Smooth client-side word-by-word typewriter reveal
      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

      if (prefersReduced || fullText.length <= 24) {
        applyMessages(() => finalList);
        setIsStreaming(false);
        return;
      }

      const tokens = fullText.match(/\S+\s*/g) ?? [fullText];
      const maxSteps = 55;
      const wordsPerTick = Math.max(1, Math.ceil(tokens.length / maxSteps));
      let cursor = 0;

      const finishReveal = () => {
        clearRevealTimer();
        activeRevealFinishRef.current = null;
        applyMessages(() => finalList);
        setIsStreaming(false);
      };

      activeRevealFinishRef.current = finishReveal;

      revealTimerRef.current = window.setInterval(() => {
        cursor = Math.min(tokens.length, cursor + wordsPerTick);
        const partial = tokens.slice(0, cursor).join("");
        applyMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, text: partial, route: result.route } : m
          )
        );
        if (cursor >= tokens.length) {
          finishReveal();
        }
      }, 24);
    },
    [
      apiKey,
      clearRevealTimer,
      controls.dailyMessageLimit,
      controls.features.liveWeb,
      controls.remoteSystemNote,
      language,
      persistVaultRecord,
      t.tabChat,
      t.tabStudy,
    ]
  );

  // Pro Chat handlers
  const handleSendChat = (text: string, attachments: Attachment[]) => {
    const userMsg: ChatMessage = {
      id: `msg_u_${Date.now()}`,
      role: "user",
      text,
      attachments: attachments.length > 0 ? attachments : undefined,
      createdAt: Date.now(),
    };
    const nextHistory = [...chatMessages, userMsg];
    void runStreamTurn({
      mode: "chat",
      sessionId: chatId,
      history: nextHistory,
      activePersona: persona,
      useLiveWeb: controls.features.liveWeb ? liveWeb : false,
    });
  };

  const handleRegenerate = (assistantMessageId: string) => {
    if (isStreaming || cooldownSeconds > 0) return;
    const idx = chatMessages.findIndex((m) => m.id === assistantMessageId);
    if (idx <= 0) return;
    const priorHistory = chatMessages.slice(0, idx);
    void runStreamTurn({
      mode: "chat",
      sessionId: chatId,
      history: priorHistory,
      activePersona: persona,
      useLiveWeb: controls.features.liveWeb ? liveWeb : false,
    });
  };

  const handleEditAndResend = (userMessageId: string, newText: string) => {
    if (isStreaming || cooldownSeconds > 0) return;
    const idx = chatMessages.findIndex((m) => m.id === userMessageId);
    if (idx < 0) return;
    const updatedUser: ChatMessage = { ...chatMessages[idx], text: newText, createdAt: Date.now() };
    const nextHistory = [...chatMessages.slice(0, idx), updatedUser];
    void runStreamTurn({
      mode: "chat",
      sessionId: chatId,
      history: nextHistory,
      activePersona: persona,
      useLiveWeb: controls.features.liveWeb ? liveWeb : false,
    });
  };

  const handleAppendVoiceTurn = (userText: string, assistantText: string) => {
    const userMsg: ChatMessage = {
      id: `msg_vu_${Date.now()}`,
      role: "user",
      text: userText,
      createdAt: Date.now(),
    };
    const assistantMsg: ChatMessage = {
      id: `msg_va_${Date.now() + 1}`,
      role: "assistant",
      text: assistantText,
      createdAt: Date.now() + 1,
      persona,
      route: "standard",
    };
    const nextList = [...chatMessages, userMsg, assistantMsg];
    setChatMessages(nextList);
    persistVaultRecord({
      id: chatId,
      kind: "chat",
      title: makeTitleFromText(nextList[0]?.text || "", t.tabChat),
      createdAt: nextList[0]?.createdAt || Date.now(),
      updatedAt: Date.now(),
      persona,
      messages: nextList,
    });
  };

  const handleNewChat = () => {
    const validMessages = chatMessages.filter(
      (m) => !m.error && (m.text.trim() || (m.attachments && m.attachments.length > 0))
    );
    if (validMessages.length > 0) {
      const firstUser = validMessages.find((m) => m.role === "user");
      persistVaultRecord({
        id: chatId,
        kind: "chat",
        title: makeTitleFromText(
          firstUser?.text || firstUser?.attachments?.[0]?.name || "",
          t.tabChat
        ),
        createdAt: firstUser?.createdAt || Date.now(),
        updatedAt: Date.now(),
        persona,
        messages: validMessages,
      });
    }
    handleStopStreaming();
    setChatId(`chat_${Date.now()}`);
    setChatMessages([]);
    setActiveTab("chat");
  };

  // Study Lab handlers
  const handleStudySolve = (prompt: string, attachments: Attachment[]) => {
    const userMsg: ChatMessage = {
      id: `st_u_${Date.now()}`,
      role: "user",
      text: prompt,
      attachments: attachments.length > 0 ? attachments : undefined,
      createdAt: Date.now(),
    };
    const nextId = studyMessages.length === 0 ? `study_${Date.now()}` : studyId;
    setStudyId(nextId);
    void runStreamTurn({
      mode: "study",
      sessionId: nextId,
      history: [userMsg],
      activePersona: "tutor",
      useLiveWeb: false,
    });
  };

  const handleStudyFollowUp = (prompt: string) => {
    const userMsg: ChatMessage = {
      id: `st_fu_${Date.now()}`,
      role: "user",
      text: prompt,
      createdAt: Date.now(),
    };
    void runStreamTurn({
      mode: "study",
      sessionId: studyId,
      history: [...studyMessages, userMsg],
      activePersona: "tutor",
      useLiveWeb: false,
    });
  };

  const handleRetryStudy = (assistantMessageId: string) => {
    if (isStreaming || cooldownSeconds > 0) return;
    const idx = studyMessages.findIndex((m) => m.id === assistantMessageId);
    if (idx <= 0) return;
    const priorHistory = studyMessages.slice(0, idx).filter((m) => !m.error);
    if (priorHistory.length === 0) return;
    void runStreamTurn({
      mode: "study",
      sessionId: studyId,
      history: priorHistory,
      activePersona: "tutor",
      useLiveWeb: false,
    });
  };

  const handleResetStudy = () => {
    handleStopStreaming();
    setStudyId(`study_${Date.now()}`);
    setStudyMessages([]);
    setStudyAttachments([]);
  };

  // Saved Vault handlers
  const handleOpenVaultRecord = (rec: VaultRecord) => {
    handleStopStreaming();
    if (rec.kind === "study" && controls.features.studyLab) {
      setStudyId(rec.id);
      setStudyMessages(rec.messages);
      const firstAtts =
        rec.messages.find((m) => m.attachments && m.attachments.length > 0)?.attachments ?? [];
      setStudyAttachments(firstAtts);
      setActiveTab("study");
    } else {
      setChatId(rec.id);
      setChatMessages(rec.messages);
      setPersona(rec.persona);
      setActiveTab("chat");
    }
  };

  const handleDeleteVaultRecord = (id: string) => {
    setVault((prev) => {
      const next = prev.filter((r) => r.id !== id);
      void saveEncryptedVault(next);
      return next;
    });
  };

  const handleClearVault = () => {
    clearEncryptedVault();
    setVault([]);
  };

  const navTabs = useMemo(() => {
    const items: Array<{ id: AppTab; label: string; Icon: typeof MessageSquare }> = [
      { id: "chat", label: t.tabChat, Icon: MessageSquare },
    ];
    if (controls.features.studyLab) {
      items.push({ id: "study", label: t.tabStudy, Icon: BookOpen });
    }
    items.push({ id: "vault", label: t.tabVault, Icon: Archive });
    return items;
  }, [controls.features.studyLab, t.tabChat, t.tabStudy, t.tabVault]);

  // Render highest-priority blocking overlays (completely hides app UI underneath)
  const blockingOverlay = activeBan ? (
    <AccountSuspendedOverlay
      ban={activeBan}
      identity={effectiveIdentity}
      nowMs={nowMs}
      language={language}
    />
  ) : appLockMode ? (
    <AppLockOverlay
      mode={appLockMode}
      message={controls.maintenanceMessage || controls.lockMessage}
      language={language}
      onRetry={() => void syncControlsNow(true)}
      retrying={retryingControls}
    />
  ) : isForceUpdateRequired ? (
    <ForceUpdateOverlay
      minRequiredVersion={controls.minRequiredVersion}
      updateNotes={controls.updateNotes}
      updateUrl={controls.updateUrl}
      language={language}
    />
  ) : null;

  if (blockingOverlay) {
    return (
      <>
        <AmbientBackdrop />
        {blockingOverlay}
      </>
    );
  }

  if (booting) {
    return (
      <div className="relative flex min-h-[100dvh] items-center justify-center">
        <AmbientBackdrop />
        <HavynLogoMark size="lg" className="animate-orb-breathe" />
      </div>
    );
  }

  // First-time Activation Flow (no stored encrypted key yet)
  if (!apiKey) {
    return (
      <>
        <AmbientBackdrop />
        <ActivationScreen
          language={language}
          theme={theme}
          onToggleLanguage={() => setLanguage((l) => (l === "en" ? "bn" : "en"))}
          onToggleTheme={() => setTheme((th) => (th === "dark" ? "light" : "dark"))}
          onActivated={handleActivated}
          onOpenBrandModal={() => setBrandOpen(true)}
        />
        <BrandModal
          open={brandOpen}
          language={language}
          vipPass={vipPass}
          onClose={() => setBrandOpen(false)}
          onViewPass={() => setShowVipModal(true)}
        />
      </>
    );
  }

  return (
    <div className="relative flex h-[100dvh] flex-col overflow-hidden">
      <AmbientBackdrop />

      {/* Top Glass Header (Compact <= 54px, single-line, safe-area aware) */}
      <header className="shrink-0 z-30 px-3 sm:px-6 pt-safe-header pb-1.5">
        <div className="glass-panel mx-auto flex h-[52px] w-full max-w-6xl items-center justify-between gap-3 rounded-2xl px-2.5 sm:px-3.5">
          {/* Frosted-Glass 'H' Havyn Logo Button opening Brand Modal */}
          <button
            type="button"
            onClick={() => setBrandOpen(true)}
            aria-label={t.aboutBrand}
            className="inline-flex min-h-[40px] items-center gap-2.5 rounded-xl pr-2.5 text-left transition-opacity hover:opacity-85 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:focus-visible:ring-white/40"
          >
            <HavynLogoMark size="sm" />
            <span className="text-[15px] font-semibold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0">
              {BRAND.name}
            </span>
          </button>

          {/* Compact Right Controls */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {cooldownSeconds > 0 && (
              <div
                role="status"
                aria-live="polite"
                className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/12 px-2.5 text-[11px] font-semibold text-amber-800 dark:border-amber-300/30 dark:bg-amber-400/15 dark:text-amber-200 tabular-nums whitespace-nowrap shrink-0"
              >
                <Timer className="h-3 w-3 shrink-0" />
                <span>{cooldownSeconds}s</span>
              </div>
            )}

            {activeTab === "chat" && chatMessages.length > 0 && (
              <button
                type="button"
                onClick={handleNewChat}
                title={t.newChat}
                aria-label={t.newChat}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">{t.newChat}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setLanguage((l) => (l === "en" ? "bn" : "en"))}
              title={t.languageLabel}
              aria-label={t.languageLabel}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white whitespace-nowrap shrink-0"
            >
              <Languages className="h-3.5 w-3.5" />
              <span>{language === "en" ? "বাংলা" : "EN"}</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme((th) => (th === "dark" ? "light" : "dark"))}
              title={t.themeLabel}
              aria-label={t.themeLabel}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white shrink-0"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title={t.settings}
              aria-label={t.settings}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white shrink-0"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Dismissible Live Broadcast Notice Banner */}
      {showNoticeBanner && controls.noticeBanner && (
        <LiveNoticeBanner
          text={controls.noticeBanner}
          onDismiss={() => {
            const txt = controls.noticeBanner || "";
            saveDismissedBanner(txt);
            setDismissedBanner(txt);
          }}
        />
      )}

      {/* Main Active Tab Content */}
      <main className="min-h-0 flex-1 overflow-hidden">
        {activeTab === "chat" && (
          <ChatView
            messages={chatMessages}
            persona={persona}
            liveWeb={controls.features.liveWeb ? liveWeb : false}
            liveWebEnabled={controls.features.liveWeb}
            voiceModeEnabled={controls.features.voiceMode}
            language={language}
            isStreaming={isStreaming}
            cooldownSeconds={cooldownSeconds}
            onChangePersona={setPersona}
            onToggleLiveWeb={() => setLiveWeb((w) => !w)}
            onSendMessage={handleSendChat}
            onStopStreaming={handleStopStreaming}
            onRegenerate={handleRegenerate}
            onEditAndResend={handleEditAndResend}
            onOpenVoice={() => setVoiceOpen(true)}
            onOpenShareCard={(question, answer) =>
              setShareState({ open: true, question, answer })
            }
          />
        )}

        {activeTab === "study" && controls.features.studyLab && (
          <StudyLabView
            messages={studyMessages}
            activeAttachments={studyAttachments}
            language={language}
            isStreaming={isStreaming}
            cooldownSeconds={cooldownSeconds}
            onSetAttachments={setStudyAttachments}
            onSolve={handleStudySolve}
            onFollowUp={handleStudyFollowUp}
            onRetryMessage={handleRetryStudy}
            onStopStreaming={handleStopStreaming}
            onResetSession={handleResetStudy}
            onOpenShareCard={(question, answer) =>
              setShareState({ open: true, question, answer })
            }
          />
        )}

        {activeTab === "vault" && (
          <VaultView
            records={vault}
            language={language}
            onOpenRecord={handleOpenVaultRecord}
            onDeleteRecord={handleDeleteVaultRecord}
            onClearAll={handleClearVault}
            onOpenShareCard={(question, answer) =>
              setShareState({ open: true, question, answer })
            }
          />
        )}
      </main>

      {/* Floating Frosted-Glass Bottom Dock (Dynamic 2 or 3 Tabs) */}
      <nav
        aria-label="Primary navigation"
        className="shrink-0 z-30 flex justify-center px-4 pt-1 pb-safe"
      >
        <div
          className={`glass-panel-strong inline-grid items-center gap-1 rounded-[24px] border-indigo-400/20 p-1.5 w-full max-w-[380px] dark:border-indigo-400/25 dark:shadow-[0_20px_50px_-14px_rgba(2,6,23,0.9),0_0_28px_-10px_rgba(34,211,238,0.22)] ${
            navTabs.length === 2 ? "grid-cols-2" : "grid-cols-3"
          }`}
        >
          {navTabs.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-[18px] px-2 text-[11px] font-medium transition-all duration-150 whitespace-nowrap ${
                  active
                    ? "border border-transparent bg-slate-950 text-white shadow-sm dark:border-cyan-300/35 dark:bg-gradient-to-br dark:from-indigo-500/85 dark:to-cyan-500/80 dark:text-white dark:shadow-[0_0_22px_-4px_rgba(34,211,238,0.5)]"
                    : "text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                <Icon className="h-[17px] w-[17px]" strokeWidth={active ? 2.2 : 1.8} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* One-Time Animated 3D Holographic VIP Welcome Pass with Name Registration */}
      {showVipModal && vipPass && (
        <VipWelcomePass
          pass={vipPass}
          deviceId={deviceId}
          language={language}
          requireRegistration={!vipPass.registered}
          onEnter={handleEnterFromVip}
        />
      )}

      {/* Brand Ownership Modal */}
      <BrandModal
        open={brandOpen}
        language={language}
        vipPass={vipPass}
        onClose={() => setBrandOpen(false)}
        onViewPass={() => setShowVipModal(true)}
      />

      {/* Settings & Security Modal */}
      <SettingsModal
        open={settingsOpen}
        theme={theme}
        language={language}
        vaultCount={vault.length}
        identity={effectiveIdentity}
        dailyUsed={dailyUsed}
        dailyLimit={controls.dailyMessageLimit}
        onClose={() => setSettingsOpen(false)}
        onSetTheme={setTheme}
        onSetLanguage={setLanguage}
        onReplaceKey={handleReplaceKey}
        onRemoveKey={handleRemoveKey}
      />

      {/* Havyn AI Solution Card Exporter */}
      <ShareCardModal
        open={shareState.open}
        question={shareState.question}
        answer={shareState.answer}
        language={language}
        onClose={() => setShareState((s) => ({ ...s, open: false }))}
      />

      {/* Hands-Free Smart Live Voice Mode */}
      <VoiceOrbModal
        open={voiceOpen && controls.features.voiceMode}
        apiKey={apiKey}
        language={language}
        persona={persona}
        liveWeb={controls.features.liveWeb ? liveWeb : false}
        remoteSystemNote={controls.remoteSystemNote}
        dailyLimitReached={controls.dailyMessageLimit > 0 && dailyUsed >= controls.dailyMessageLimit}
        dailyLimit={controls.dailyMessageLimit}
        messages={chatMessages}
        onClose={() => setVoiceOpen(false)}
        onAppendVoiceTurn={handleAppendVoiceTurn}
        onMessageSent={() => setDailyUsed(incrementDailyMessageCount())}
      />

      {/* Non-blocking Remote Alerts (when not locked/suspended) */}
      {!activeBan && !isForceUpdateRequired && !appLockMode && unreadWarning && (
        <DirectWarningModal
          warning={unreadWarning}
          language={language}
          onAcknowledge={(id) => setDismissedWarnings(addDismissedWarningId(id))}
        />
      )}

      {!activeBan &&
        !isForceUpdateRequired &&
        !appLockMode &&
        !unreadWarning &&
        activeUrgentPopup && (
          <UrgentBroadcastModal
            popup={activeUrgentPopup}
            language={language}
            onDismiss={(id) => setDismissedPopups(addDismissedPopupId(id))}
          />
        )}
    </div>
  );
}
