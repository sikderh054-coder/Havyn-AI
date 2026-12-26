import { Attachment } from "../types/havyn";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export const SUPPORTED_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,image/heic,application/pdf,text/plain,text/markdown,text/csv,application/json";

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function compressImage(dataUrl: string, mimeType: string): Promise<{ data: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        const base64 = dataUrl.split(",")[1] || "";
        resolve({ data: base64, mimeType, previewUrl: dataUrl });
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const outMime = mimeType === "image/png" ? "image/png" : "image/jpeg";
      const outUrl = canvas.toDataURL(outMime, 0.86);

      // Build lightweight thumbnail for offline vault display
      const thumbScale = Math.min(1, 360 / Math.max(width, height));
      const thumbCanvas = document.createElement("canvas");
      thumbCanvas.width = Math.max(1, Math.round(width * thumbScale));
      thumbCanvas.height = Math.max(1, Math.round(height * thumbScale));
      const tCtx = thumbCanvas.getContext("2d");
      tCtx?.drawImage(img, 0, 0, thumbCanvas.width, thumbCanvas.height);
      const previewUrl = thumbCanvas.toDataURL("image/jpeg", 0.72);

      resolve({
        data: outUrl.split(",")[1] || "",
        mimeType: outMime,
        previewUrl,
      });
    };
    img.onerror = () => {
      resolve({ data: dataUrl.split(",")[1] || "", mimeType, previewUrl: dataUrl });
    };
    img.src = dataUrl;
  });
}

function inferMimeType(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "md") return "text/markdown";
  if (ext === "txt") return "text/plain";
  if (ext === "csv") return "text/csv";
  if (ext === "json") return "application/json";
  if (ext === "pdf") return "application/pdf";
  if (ext === "png") return "image/png";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "webp") return "image/webp";
  return "application/octet-stream";
}

export async function processSelectedFile(file: File): Promise<{ attachment?: Attachment; error?: string }> {
  if (file.size > MAX_FILE_BYTES) {
    return { error: `"${file.name}" exceeds the 10 MB limit.` };
  }

  const mimeType = inferMimeType(file);
  const allowed = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/heic",
    "image/heif",
    "application/pdf",
    "text/plain",
    "text/markdown",
    "text/csv",
    "application/json",
  ];
  if (!allowed.includes(mimeType)) {
    return { error: `Unsupported file type for "${file.name}". Please upload an image, PDF, or text file.` };
  }

  const dataUrl = await readFileAsDataUrl(file);
  const id = `att_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  if (mimeType.startsWith("image/")) {
    const compressed = await compressImage(dataUrl, mimeType);
    return {
      attachment: {
        id,
        name: file.name || "scan.jpg",
        mimeType: compressed.mimeType,
        size: file.size,
        data: compressed.data,
        previewUrl: compressed.previewUrl,
      },
    };
  }

  const base64 = dataUrl.split(",")[1] || "";
  return {
    attachment: {
      id,
      name: file.name,
      mimeType,
      size: file.size,
      data: base64,
    },
  };
}
