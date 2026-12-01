function drawCover(
  source: CanvasImageSource,
  sw: number,
  sh: number,
  maxEdge: number,
): HTMLCanvasElement {
  const scale = Math.min(1, maxEdge / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not prepare that photo.");
  ctx.drawImage(source, 0, 0, w, h);
  return canvas;
}

export function canvasToJpeg(canvas: HTMLCanvasElement, quality = 0.82): string {
  let q = quality;
  let url = canvas.toDataURL("image/jpeg", q);
  while (url.length > 1_450_000 && q > 0.45) {
    q -= 0.08;
    url = canvas.toDataURL("image/jpeg", q);
  }
  if (url.length > 1_700_000) {
    throw new Error("That photo is still too large. Try another.");
  }
  return url;
}

export async function shareJpegFile(dataUrl: string, caption: string): Promise<"shared" | "saved" | "cancelled"> {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  const file = new File([blob], "emigo-moment.jpg", { type: "image/jpeg" });
  const payload = { files: [file], title: "Emigo", text: caption.trim() || "A photo from Emigo" };
  if (typeof navigator.share === "function" && (typeof navigator.canShare !== "function" || navigator.canShare(payload))) {
    try {
      await navigator.share(payload);
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
      throw error;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "emigo-moment.jpg";
  link.click();
  URL.revokeObjectURL(url);
  return "saved";
}

export async function blobToJpeg(file: Blob, maxEdge: number, quality = 0.82): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const canvas = drawCover(bitmap, bitmap.width, bitmap.height, maxEdge);
    return canvasToJpeg(canvas, quality);
  } finally {
    bitmap.close();
  }
}

/** Center-crop a bitmap into a square, then scale. Zoom > 1 tightens the crop. */
export function cropSquareJpeg(
  bitmap: ImageBitmap,
  zoom: number,
  maxEdge: number,
  quality = 0.84,
): string {
  const z = Math.min(2.4, Math.max(1, zoom));
  const side = Math.min(bitmap.width, bitmap.height) / z;
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;
  const edge = Math.max(1, Math.min(maxEdge, Math.round(side)));
  const canvas = document.createElement("canvas");
  canvas.width = edge;
  canvas.height = edge;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not crop that photo.");
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, edge, edge);
  return canvasToJpeg(canvas, quality);
}
