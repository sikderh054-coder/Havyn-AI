import { Attachment, ChatMessage, Citation, Language, Persona, RouteTier } from "../types/havyn";

const REQUEST_TIMEOUT_MS = 30000;

export async function validateApiKey(apiKey: string): Promise<{ valid: boolean; message?: string }> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    return { valid: false, message: "Please paste a valid access key." };
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { valid: false, message: "You appear to be offline. Please reconnect to the internet and try again." };
  }
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(trimmedKey)}`,
      { method: "GET" }
    );
    if (res.ok) {
      return { valid: true };
    }
    const errBody = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    let msg =
      typeof errBody?.error?.message === "string" && errBody.error.message.trim()
        ? errBody.error.message.trim()
        : "Your access key could not be verified. Please check that you copied the full key.";
    if (trimmedKey.length >= 10) {
      msg = msg.split(trimmedKey).join("[redacted]");
    }
    return { valid: false, message: msg };
  } catch {
    return { valid: false, message: "Network connection failed. Please check your internet and try again." };
  }
}

export interface ChatRequestOptions {
  apiKey: string;
  messages: ChatMessage[];
  persona: Persona;
  mode: "chat" | "study";
  liveWeb: boolean;
  language: Language;
  remoteSystemNote?: string;
  signal?: AbortSignal;
}

export type ChatRequestResult =
  | {
      ok: true;
      text: string;
      citations: Citation[];
      route: RouteTier;
    }
  | {
      ok: false;
      code: "rate_limit" | "auth" | "empty" | "offline" | "timeout" | "server" | "aborted";
      message: string;
      retryAfterSeconds?: number;
    };

function serializeAttachments(attachments?: Attachment[]) {
  if (!attachments || attachments.length === 0) return undefined;
  return attachments
    .filter((a) => Boolean(a.data))
    .map((a) => ({
      name: a.name,
      mimeType: a.mimeType,
      data: a.data,
    }));
}

// Client-side clean history filter: exclude error bubbles & empty entries before sending
function sanitizeHistoryForRequest(messages: ChatMessage[]) {
  const valid = messages
    .filter((m) => {
      if (!m || m.error) return false;
      const hasText = typeof m.text === "string" && m.text.trim().length > 0;
      const hasAtt = Array.isArray(m.attachments) && m.attachments.some((a) => Boolean(a.data));
      return hasText || hasAtt;
    })
    .map((m) => ({
      role: m.role,
      text: typeof m.text === "string" ? m.text.trim() : "",
      attachments: serializeAttachments(m.attachments),
    }));

  // Ensure strict alternating user/assistant turns starting with user
  const alternating: typeof valid = [];
  for (const item of valid) {
    if (alternating.length === 0 && item.role !== "user") continue;
    const prev = alternating[alternating.length - 1];
    if (prev && prev.role === item.role) {
      prev.text = [prev.text, item.text].filter(Boolean).join("\n\n");
      if (item.attachments?.length) {
        prev.attachments = [...(prev.attachments ?? []), ...item.attachments];
      }
    } else {
      alternating.push({ ...item });
    }
  }
  return alternating;
}

export async function requestHavynChat(opts: ChatRequestOptions): Promise<ChatRequestResult> {
  // Proactive offline guard
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return {
      ok: false,
      code: "offline",
      message:
        opts.language === "bn"
          ? "আপনি বর্তমানে অফলাইনে আছেন। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।"
          : "You appear to be offline. Please check your internet connection and tap Retry.",
    };
  }

  const cleanMessages = sanitizeHistoryForRequest(opts.messages);
  if (cleanMessages.length === 0) {
    return {
      ok: false,
      code: "empty",
      message: "No valid message content to send. Please enter a prompt and try again.",
    };
  }

  const payload = {
    persona: opts.persona,
    mode: opts.mode,
    liveWeb: opts.liveWeb,
    language: opts.language,
    remoteSystemNote: opts.remoteSystemNote?.trim() || undefined,
    messages: cleanMessages,
  };

  const maxAttempts = 2; // Primary attempt + 1 automatic retry on transient network drops
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (opts.signal?.aborted) {
      return { ok: false, code: "aborted", message: "" };
    }

    const attemptController = new AbortController();
    let timedOut = false;

    const onExternalAbort = () => attemptController.abort();
    opts.signal?.addEventListener("abort", onExternalAbort, { once: true });

    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      attemptController.abort();
    }, REQUEST_TIMEOUT_MS);

    let res: Response;
    try {
      res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-havyn-key": opts.apiKey.trim(),
        },
        body: JSON.stringify(payload),
        signal: attemptController.signal,
      });
    } catch (err) {
      window.clearTimeout(timeoutId);
      opts.signal?.removeEventListener("abort", onExternalAbort);

      if (opts.signal?.aborted) {
        return { ok: false, code: "aborted", message: "" };
      }

      if (timedOut) {
        return {
          ok: false,
          code: "timeout",
          message:
            opts.language === "bn"
              ? "অনুরোধটি ৩০ সেকেন্ডের বেশি সময় নিয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।"
              : "The request took longer than 30 seconds and timed out. Please tap Retry.",
        };
      }

      // 1 automatic retry on transient network drop
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }

      const detail = err instanceof Error ? err.message : "";
      return {
        ok: false,
        code: "server",
        message:
          opts.language === "bn"
            ? "সংযোগ বিচ্ছিন্ন হয়েছে। অনুগ্রহ করে ইন্টারনেট দেখে আবার চেষ্টা করুন।"
            : `Connection dropped while reaching Havyn AI${detail ? ` (${detail})` : ""}. Please tap Retry.`,
      };
    }

    window.clearTimeout(timeoutId);
    opts.signal?.removeEventListener("abort", onExternalAbort);

    let data: {
      text?: string;
      citations?: Citation[];
      route?: RouteTier;
      code?: string;
      message?: string;
      retryAfterSeconds?: number;
    } = {};

    try {
      data = (await res.json()) as typeof data;
    } catch {
      if (attempt < maxAttempts && (res.status === 502 || res.status === 503 || res.status === 504)) {
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }
      return {
        ok: false,
        code: "server",
        message: `Unexpected server response (HTTP ${res.status}). Please tap Retry.`,
      };
    }

    if (!res.ok) {
      // Automatic retry once for transient 502/503/504 gateway errors (except empty content)
      if (
        attempt < maxAttempts &&
        data.code !== "empty" &&
        (res.status === 502 || res.status === 503 || res.status === 504)
      ) {
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }

      const errCode =
        data.code === "rate_limit" || res.status === 429
          ? "rate_limit"
          : data.code === "auth" || res.status === 401
          ? "auth"
          : data.code === "empty"
          ? "empty"
          : "server";

      return {
        ok: false,
        code: errCode,
        message: data.message || `Request failed (HTTP ${res.status}). Please tap Retry.`,
        retryAfterSeconds: typeof data.retryAfterSeconds === "number" ? data.retryAfterSeconds : undefined,
      };
    }

    const text = typeof data.text === "string" ? data.text.trim() : "";
    if (!text) {
      return {
        ok: false,
        code: "empty",
        message: "Havyn AI returned an empty response. Please tap Retry or rephrase your prompt.",
      };
    }

    return {
      ok: true,
      text,
      citations: Array.isArray(data.citations) ? data.citations : [],
      route: data.route ?? "standard",
    };
  }

  return {
    ok: false,
    code: "server",
    message: "Unable to complete request. Please tap Retry.",
  };
}
