export interface ClipboardWriter {
  writeText(text: string): Promise<void>;
}

export async function copyTextToClipboard(
  text: string,
  clipboard?: ClipboardWriter,
  fallback?: () => boolean
): Promise<boolean> {
  if (!text) return false;

  if (clipboard) {
    try {
      await clipboard.writeText(text);
      return true;
    } catch {
      // Try the injected fallback (for example, execCommand in a page context).
    }
  }

  return fallback?.() ?? false;
}
