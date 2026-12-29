interface CapturePayload {
  rect: { x: number; y: number; width: number; height: number };
  viewport: { width: number; height: number };
}

chrome.runtime.onInstalled.addListener(() => {
  console.info("[MangaTranslator] service worker started");
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "CAPTURE_REGION") return false;
  handleCapture(message.payload as CapturePayload, sender.tab?.id)
    .then((result) => sendResponse(result))
    .catch((err) => sendResponse({ error: String(err) }));
  return true;
});

async function handleCapture(
  payload: CapturePayload,
  tabId?: number
): Promise<{ ok: boolean; bytes: number; error?: string }> {
  if (tabId === undefined) return { ok: false, bytes: 0, error: "no tab context" };

  const { rect, viewport } = payload;

  const dataUrl = await chrome.tabs.captureVisibleTab(undefined, {
    format: "png",
  });
  const blob = await (await fetch(dataUrl)).blob();
  const img = await createImageBitmap(blob);

  // The screenshot may be at device-pixel resolution while the content
  // script reports CSS pixels, so derive scale from the image itself.
  const scale = viewport.width > 0 ? img.width / viewport.width : 1;

  const sx = Math.round(rect.x * scale);
  const sy = Math.round(rect.y * scale);
  const sw = Math.round(rect.width * scale);
  const sh = Math.round(rect.height * scale);

  const out = new OffscreenCanvas(sw, sh);
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("2d context unavailable in service worker");
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  img.close();

  const cropped = await out.convertToBlob({ type: "image/png" });
  const b64 = dataUrlToBase64(cropped);

  await chrome.storage.local.set({ lastCapturedRegion: { dataUrl: b64, bytes: cropped.size, rect } });

  console.info("[MangaTranslator] captured", { sw, sh, scale, bytes: cropped.size });
  return { ok: true, bytes: cropped.size };
}

function dataUrlToBase64(blob: Blob): string {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
