import { useState, useEffect, useRef } from 'react';
import { dataUrlToBlob } from '../features/capture/crop';
import {
  createDefaultOcrEngine,
  inferOcrOrientation,
  getOcrErrorPublicMessage,
  normalizeOcrText,
  preprocessOcrBlob,
  type OcrEngine,
  type OcrOrientation,
  type OcrPreprocessMode,
  type OcrResult,
} from '../features/ocr';
import type {
  StartSelectionResponse,
  TranslationStreamEvent,
  ShowResultsPayload,
} from '../shared/messages';
import { getSettings, saveSettings } from '../shared/storage';
import type { FlowStatusRecord, TranslationConfig } from '../shared/types';
import { TRANSLATION_TARGET_LANGUAGES } from '../shared/translationLanguages';

type OrientationChoice = 'auto' | OcrOrientation;

interface OcrRunMeta {
  preprocessMode: OcrPreprocessMode;
  scale: number;
  inverted: boolean;
  resolvedOrientation: OcrOrientation;
}

async function showResultsOnPage(payload: ShowResultsPayload): Promise<void> {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tabId = tabs[0]?.id;
    if (tabId === undefined) return;
    await chrome.tabs.sendMessage(tabId, {
      type: 'SHOW_RESULTS',
      payload,
    });
  } catch {
    // The floating panel is optional outside regular webpages with content scripts.
  }
}

export default function PopupApp() {
  const [status, setStatus] = useState('Ready');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [capturedAt, setCapturedAt] = useState<number | null>(null);
  const [capturedSize, setCapturedSize] = useState<{ width: number; height: number } | null>(null);
  const [orientationChoice, setOrientationChoice] = useState<OrientationChoice>('vertical');
  const [preprocessMode, setPreprocessMode] = useState<OcrPreprocessMode>('contrast');
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const [ocrMeta, setOcrMeta] = useState<OcrRunMeta | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [translationRunning, setTranslationRunning] = useState(false);
  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [translationConfig, setTranslationConfig] = useState<
    Omit<TranslationConfig, 'apiKey'>
  >({
    endpoint: 'http://localhost:3001/v1',
    model: 'gpt-4o-mini',
    targetLang: 'pt-BR',
  });
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [hasSavedApiKey, setHasSavedApiKey] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState<string | null>(null);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsMessage, setModelsMessage] = useState<string | null>(null);
  const ocrEngineRef = useRef<OcrEngine | null>(null);

  useEffect(() => {
    getSettings()
      .then((settings) => {
        setTranslationConfig({
          endpoint: settings.translation.endpoint,
          model: settings.translation.model,
          targetLang: settings.translation.targetLang,
        });
        setHasSavedApiKey(Boolean(settings.translation.apiKey));
        setOrientationChoice(
          settings.ocrPreferVertical ? 'vertical' : 'horizontal'
        );
      })
      .catch(() => {
        setSettingsMessage('Could not load saved settings.');
      });
    return () => {
      void ocrEngineRef.current?.terminate();
      ocrEngineRef.current = null;
    };
  }, []);

  useEffect(() => {
    setOcrResult(null);
    setOcrMeta(null);
    setOcrError(null);
    setOcrProgress(null);
    setTranslatedText(null);
    setTranslationError(null);
  }, [capturedAt]);

  useEffect(() => {
    const refreshCaptureState = () => {
      chrome.storage.local.get(
        ['lastCapturedRegion', 'lastCaptureStatus', 'lastFlowState'],
        (result) => {
          const region = result.lastCapturedRegion as
            | { dataUrl?: string; capturedAt?: number; width?: number; height?: number }
            | undefined;
          const captureStatus = result.lastCaptureStatus as
            | {
                ok: boolean;
                error?: string;
                rejected?: boolean;
                bytes?: number;
                width?: number;
                height?: number;
                capturedAt?: number;
              }
            | undefined;
          const flowState = result.lastFlowState as FlowStatusRecord | undefined;

          const updateRegionSize = (r?: { width?: number; height?: number }) => {
            if (typeof r?.width === 'number' && typeof r?.height === 'number') {
              setCapturedSize({ width: r.width, height: r.height });
            } else if (
              typeof captureStatus?.width === 'number' &&
              typeof captureStatus?.height === 'number'
            ) {
              setCapturedSize({ width: captureStatus.width, height: captureStatus.height });
            } else {
              setCapturedSize(null);
            }
          };

          const hasNewerFlowOutcome =
            flowState !== undefined &&
            flowState.updatedAt > (captureStatus?.capturedAt ?? 0);

          if (hasNewerFlowOutcome) {
            if (flowState.outcome === 'error') {
              setCapturedImage(null);
              setCapturedAt(null);
              setCapturedSize(null);
            } else if (region?.dataUrl) {
              setCapturedImage(region.dataUrl);
              setCapturedAt(region.capturedAt ?? null);
              updateRegionSize(region);
            }
            const label =
              flowState.outcome === 'rejected'
                ? 'Selection rejected'
                : flowState.outcome === 'cancelled'
                  ? 'Selection cancelled'
                  : 'Capture failed';
            const reasonSuffix = flowState.reason ? ` (${flowState.reason})` : '';
            setStatus(`${label}${reasonSuffix} · IDLE`);
            return;
          }

          if (captureStatus && !captureStatus.ok) {
            if (!captureStatus.rejected) {
              setCapturedImage(null);
              setCapturedAt(null);
              setCapturedSize(null);
            } else if (region?.dataUrl) {
              setCapturedImage(region.dataUrl);
              setCapturedAt(region.capturedAt ?? null);
              updateRegionSize(region);
            }
            const prefix = captureStatus.rejected ? 'Selection rejected' : 'Capture failed';
            setStatus(
              captureStatus.error ? `${prefix}: ${captureStatus.error}` : prefix
            );
          } else if (region?.dataUrl) {
            setCapturedImage(region.dataUrl);
            setCapturedAt(region.capturedAt ?? null);
            updateRegionSize(region);
            const hasDimensions =
              typeof captureStatus?.width === 'number' &&
              typeof captureStatus?.height === 'number';
            if (hasDimensions && captureStatus?.bytes) {
              setStatus(
                `Region captured (${captureStatus.width} × ${captureStatus.height} px, ${captureStatus.bytes} bytes)`
              );
            } else if (captureStatus?.bytes) {
              setStatus(`Region captured (${captureStatus.bytes} bytes)`);
            } else {
              setStatus('Region captured');
            }
          }
        }
      );
    };

    refreshCaptureState();
    chrome.storage.onChanged.addListener(refreshCaptureState);
    return () => chrome.storage.onChanged.removeListener(refreshCaptureState);
  }, []);

  const startSelection = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined) {
      setStatus('No active tab found');
      return;
    }
    try {
      const response = (await chrome.tabs.sendMessage(tab.id, {
        type: 'START_SELECTION',
      })) as StartSelectionResponse | undefined;
      if (response?.status === 'busy') {
        setStatus('Capture in progress, please wait');
        return;
      }
      if (response?.status === 'already_selecting') {
        setStatus('Selection already active on the page');
        return;
      }
      setStatus('Selection started — draw the region on the page');
    } catch {
      setStatus('Reload this page or open a regular webpage to select');
    }
  };

  const runOcr = async () => {
    if (!capturedImage || ocrRunning) return;

    setOcrRunning(true);
    setOcrError(null);
    setOcrResult(null);
    setOcrMeta(null);
    setOcrProgress('Preprocessing image…');

    try {
      if (!ocrEngineRef.current) {
        ocrEngineRef.current = createDefaultOcrEngine();
      }
      const rawBlob = dataUrlToBlob(capturedImage);
      const preprocessed = await preprocessOcrBlob(rawBlob, {
        mode: preprocessMode,
      });

      const resolvedOrientation: OcrOrientation =
        orientationChoice === 'auto'
          ? inferOcrOrientation(
              capturedSize?.width ?? preprocessed.width,
              capturedSize?.height ?? preprocessed.height
            )
          : orientationChoice;

      setOcrProgress(`Initializing ${resolvedOrientation} OCR…`);

      const result = await ocrEngineRef.current.recognize(preprocessed.blob, {
        orientation: resolvedOrientation,
        onProgress: ({ status: stage, progress }) => {
          const pct = Math.round(progress * 100);
          setOcrProgress(`${stage} (${pct}%)`);
        },
      });
      setOcrResult({
        ...result,
        text: normalizeOcrText(result.text),
      });
      setOcrMeta({
        preprocessMode: preprocessed.mode,
        scale: preprocessed.scale,
        inverted: preprocessed.inverted,
        resolvedOrientation,
      });
      setOcrProgress(null);
      console.info('[MangaTranslator] ocr complete', {
        language: result.language,
        psm: result.psm,
        orientation: resolvedOrientation,
        preprocessMode: preprocessed.mode,
        scale: preprocessed.scale,
        inverted: preprocessed.inverted,
        durationMs: result.durationMs,
        confidence: Math.round(result.confidence),
        charCount: result.text.length,
      });
    } catch (err) {
      const message = getOcrErrorPublicMessage(err);
      setOcrError(message);
      setOcrProgress(null);
      console.error('[MangaTranslator] ocr failed', { error: message });
    } finally {
      setOcrRunning(false);
    }
  };

  const runTranslation = () => {
    if (!ocrResult?.text || translationRunning) return;

    let streamedText = '';
    setTranslationRunning(true);
    setTranslatedText(null);
    setTranslationError(null);
    void showResultsOnPage({
      originalText: ocrResult.text,
      translatedText: '',
      targetLang: translationConfig.targetLang,
      status: 'loading',
    });
    try {
      const port = chrome.runtime.connect({ name: 'translation' });
      let completed = false;
      const heartbeat = window.setInterval(() => {
        port.postMessage({ type: 'TRANSLATION_PING' });
      }, 15_000);
      port.postMessage({ type: 'TRANSLATION_PING' });
      port.onMessage.addListener((event: TranslationStreamEvent) => {
        if (event.type === 'TRANSLATION_PONG') return;
        if (event.type === 'TRANSLATION_CHUNK') {
          streamedText += event.text;
          setTranslatedText((current) => {
            const next = `${current ?? ''}${event.text}`;
            void showResultsOnPage({
              originalText: ocrResult.text,
              translatedText: next,
              targetLang: translationConfig.targetLang,
              status: 'streaming',
            });
            return next;
          });
          return;
        }
        completed = true;
        window.clearInterval(heartbeat);
        setTranslationRunning(false);
        if (event.type === 'TRANSLATION_COMPLETE') {
          setTranslatedText(event.translatedText);
          void showResultsOnPage({
            originalText: ocrResult.text,
            translatedText: event.translatedText,
            targetLang: translationConfig.targetLang,
            status: 'complete',
          });
        } else {
          setTranslationError(event.error);
          void showResultsOnPage({
            originalText: ocrResult.text,
            translatedText: streamedText,
            targetLang: translationConfig.targetLang,
            status: 'error',
            error: event.error,
          });
        }
        port.disconnect();
      });
      port.onDisconnect.addListener(() => {
        window.clearInterval(heartbeat);
        if (!completed) {
          setTranslationError('The translation connection was interrupted.');
          setTranslationRunning(false);
          void showResultsOnPage({
            originalText: ocrResult.text,
            translatedText: streamedText,
            targetLang: translationConfig.targetLang,
            status: 'error',
            error: 'The translation connection was interrupted.',
          });
        }
      });
      port.postMessage({
        type: 'TRANSLATE_TEXT',
        text: ocrResult.text,
        targetLang: translationConfig.targetLang,
      });
    } catch {
      setTranslationRunning(false);
      setTranslationError('The translation request failed.');
      void showResultsOnPage({
        originalText: ocrResult.text,
        translatedText: streamedText,
        targetLang: translationConfig.targetLang,
        status: 'error',
        error: 'The translation request failed.',
      });
    }
  };

  const saveTranslationSettings = async () => {
    setSettingsSaving(true);
    setSettingsMessage(null);
    try {
      const current = await getSettings();
      await saveSettings({
        translation: {
          ...current.translation,
          ...translationConfig,
          apiKey: apiKeyInput.trim() || current.translation.apiKey,
        },
      });
      setApiKeyInput('');
      setHasSavedApiKey(
        Boolean(apiKeyInput.trim() || current.translation.apiKey)
      );
      setSettingsMessage('Translation settings saved locally.');
    } catch {
      setSettingsMessage('Could not save translation settings.');
    } finally {
      setSettingsSaving(false);
    }
  };

  const removeSavedApiKey = async () => {
    setSettingsSaving(true);
    setSettingsMessage(null);
    try {
      const current = await getSettings();
      await saveSettings({
        translation: { ...current.translation, apiKey: '' },
      });
      setHasSavedApiKey(false);
      setApiKeyInput('');
      setSettingsMessage('Saved API key removed.');
    } catch {
      setSettingsMessage('Could not remove the saved API key.');
    } finally {
      setSettingsSaving(false);
    }
  };

  const discoverModels = async () => {
    setModelsLoading(true);
    setModelsMessage(null);
    setAvailableModels([]);
    try {
      const current = await getSettings();
      await saveSettings({
        translation: {
          ...current.translation,
          ...translationConfig,
          apiKey: apiKeyInput.trim() || current.translation.apiKey,
        },
      });
      setApiKeyInput('');
      setHasSavedApiKey(
        Boolean(apiKeyInput.trim() || current.translation.apiKey)
      );

      const response = await chrome.runtime.sendMessage({
        type: 'LIST_TRANSLATION_MODELS',
      }) as
        | { ok: true; models: string[]; selectedModel: string }
        | { ok: false; error: string; code: string };

      if (!response.ok) {
        setModelsMessage(response.error);
        return;
      }

      setAvailableModels(response.models);
      if (response.models.length === 0) {
        setModelsMessage('No translation models were returned by /models.');
      } else if (
        response.selectedModel &&
        !response.models.includes(response.selectedModel)
      ) {
        setModelsMessage(
          `The configured model "${response.selectedModel}" is not in /models. Choose another model.`
        );
      } else {
        setModelsMessage(`${response.models.length} translation models available.`);
      }
    } catch {
      setModelsMessage('Could not discover translation models.');
    } finally {
      setModelsLoading(false);
    }
  };

  const selectStyle = {
    flex: 1,
    fontSize: 11,
    padding: '4px 6px',
    borderRadius: 4,
    border: '1px solid #cbd5e1',
    background: '#fff',
    color: '#0f172a',
  } as const;
  const configInputStyle = {
    width: '100%',
    boxSizing: 'border-box' as const,
    fontSize: 11,
    padding: '6px',
    borderRadius: 4,
    border: '1px solid #cbd5e1',
    background: '#fff',
    color: '#0f172a',
  };

  return (
    <div style={{ width: 290, padding: 12, fontFamily: 'sans-serif' }}>
      <h1 style={{ fontSize: 16, margin: '0 0 8px' }}>Manga Translator</h1>
      <p style={{ fontSize: 12, color: '#666', margin: '0 0 12px' }}>{status}</p>
      <details style={{ marginBottom: 10 }}>
        <summary style={{ cursor: 'pointer', fontSize: 12 }}>
          Translation settings
          {hasSavedApiKey ? ' · API key saved' : ' · API key not set'}
        </summary>
        <div style={{ display: 'grid', gap: 7, marginTop: 8 }}>
          <label style={{ fontSize: 11 }}>
            Local API endpoint
            <input
              aria-label="Local API endpoint"
              type="url"
              value={translationConfig.endpoint}
              onChange={(event) =>
                setTranslationConfig({
                  ...translationConfig,
                  endpoint: event.target.value,
                })
              }
              style={configInputStyle}
            />
          </label>
          <label style={{ fontSize: 11 }}>
            Model ID
            {availableModels.length > 0 ? (
              <select
                aria-label="Model ID"
                value={
                  availableModels.includes(translationConfig.model)
                    ? translationConfig.model
                    : ''
                }
                onChange={async (event) => {
                  const model = event.target.value;
                  setTranslationConfig({
                    ...translationConfig,
                    model,
                  });
                  try {
                    const current = await getSettings();
                    await saveSettings({
                      translation: {
                        ...current.translation,
                        ...translationConfig,
                        model,
                        apiKey: apiKeyInput.trim() || current.translation.apiKey,
                      },
                    });
                    setModelsMessage(`Selected model "${model}" and saved it locally.`);
                  } catch {
                    setModelsMessage('Could not persist the selected model.');
                  }
                }}
                style={configInputStyle}
              >
                {!availableModels.includes(translationConfig.model) && (
                  <option value="" disabled>
                    Select an available model
                  </option>
                )}
                {availableModels.map((model) => (
                  <option key={model} value={model}>{model}</option>
                ))}
              </select>
            ) : (
              <input
                aria-label="Model ID"
                value={translationConfig.model}
                onChange={(event) =>
                  setTranslationConfig({
                    ...translationConfig,
                    model: event.target.value,
                  })
                }
                style={configInputStyle}
              />
            )}
          </label>
          <button
            onClick={discoverModels}
            disabled={modelsLoading || settingsSaving}
            style={{ ...configInputStyle, cursor: 'pointer' }}
          >
            {modelsLoading ? 'Discovering models…' : 'Discover models'}
          </button>
          {modelsMessage && (
            <p style={{ fontSize: 11, color: '#475569', margin: 0 }}>
              {modelsMessage}
            </p>
          )}
          <label style={{ fontSize: 11 }}>
            API key
            <input
              aria-label="API key"
              type="password"
              autoComplete="new-password"
              value={apiKeyInput}
              placeholder={
                hasSavedApiKey ? 'Saved; enter a new key to replace' : 'Enter API key'
              }
              onChange={(event) => setApiKeyInput(event.target.value)}
              style={configInputStyle}
            />
          </label>
          <label style={{ fontSize: 11 }}>
            Target language
            <select
              aria-label="Target language"
              value={translationConfig.targetLang}
              onChange={(event) =>
                setTranslationConfig({
                  ...translationConfig,
                  targetLang: event.target.value as TranslationConfig['targetLang'],
                })
              }
              style={configInputStyle}
            >
              {TRANSLATION_TARGET_LANGUAGES.map((language) => (
                <option key={language.code} value={language.code}>
                  {language.label}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={saveTranslationSettings}
            disabled={settingsSaving}
            style={{ ...configInputStyle, cursor: 'pointer' }}
          >
            {settingsSaving ? 'Saving…' : 'Save settings'}
          </button>
          {hasSavedApiKey && (
            <button
              onClick={removeSavedApiKey}
              disabled={settingsSaving}
              style={{ ...configInputStyle, cursor: 'pointer' }}
            >
              Remove saved API key
            </button>
          )}
          {settingsMessage && (
            <p style={{ fontSize: 11, color: '#555', margin: 0 }}>
              {settingsMessage}
            </p>
          )}
          <p style={{ fontSize: 10, color: '#666', margin: 0 }}>
            The key is stored in this extension’s local storage and is not logged.
          </p>
        </div>
      </details>
      <button
        onClick={startSelection}
        style={{
          width: '100%',
          padding: 8,
          background: '#00c8ff',
          color: '#fff',
          border: 'none',
          borderRadius: 6,
          cursor: 'pointer',
          fontSize: 13,
        }}
      >
        Select region
      </button>
      {capturedImage && (
        <div style={{ marginTop: 12 }}>
          <h2 style={{ fontSize: 12, margin: '0 0 4px' }}>Last capture</h2>
          <img
            src={capturedImage}
            alt="Captured region"
            style={{ width: '100%', borderRadius: 4, border: '1px solid #ddd' }}
          />
          <div
            style={{
              display: 'flex',
              gap: 6,
              marginTop: 8,
            }}
          >
            <select
              aria-label="OCR orientation"
              value={orientationChoice}
              disabled={ocrRunning}
              onChange={(e) => setOrientationChoice(e.target.value as OrientationChoice)}
              style={selectStyle}
            >
              <option value="vertical">Vertical (jpn_vert)</option>
              <option value="horizontal">Horizontal (jpn)</option>
              <option value="auto">Auto</option>
            </select>
            <select
              aria-label="OCR preprocessing"
              value={preprocessMode}
              disabled={ocrRunning}
              onChange={(e) => setPreprocessMode(e.target.value as OcrPreprocessMode)}
              style={selectStyle}
            >
              <option value="contrast">Contrast</option>
              <option value="binarize">Binarize (Otsu)</option>
              <option value="none">Preprocess: Off</option>
            </select>
          </div>
          <button
            onClick={runOcr}
            disabled={ocrRunning}
            style={{
              width: '100%',
              marginTop: 6,
              padding: 7,
              background: ocrRunning ? '#94a3b8' : '#111827',
              color: '#fff',
              border: 'none',
              borderRadius: 6,
              cursor: ocrRunning ? 'wait' : 'pointer',
              fontSize: 12,
            }}
          >
            {ocrRunning ? 'Running OCR…' : 'Run OCR (JP)'}
          </button>
          {ocrProgress && (
            <p style={{ fontSize: 11, color: '#555', margin: '6px 0 0' }}>
              {ocrProgress}
            </p>
          )}
          {ocrError && (
            <p style={{ fontSize: 11, color: '#b91c1c', margin: '6px 0 0' }}>
              OCR failed: {ocrError}
            </p>
          )}
          {ocrResult && (
            <div style={{ marginTop: 8 }}>
              <div
                style={{
                  fontSize: 10,
                  color: '#666',
                  marginBottom: 4,
                }}
              >
                {ocrResult.language} · PSM {ocrResult.psm}
                {ocrMeta
                  ? ` · ${ocrMeta.scale}x · ${ocrMeta.preprocessMode}${ocrMeta.inverted ? ' · inv' : ''}`
                  : ''}
                {` · ${ocrResult.durationMs}ms · conf ${ocrResult.confidence.toFixed(0)}%`}
              </div>
              <pre
                style={{
                  margin: 0,
                  padding: 8,
                  fontSize: 13,
                  lineHeight: 1.4,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 4,
                  fontFamily:
                    '"Noto Sans JP", "Yu Gothic UI", "Meiryo", sans-serif',
                  maxHeight: 140,
                  overflowY: 'auto',
                }}
              >
                {ocrResult.text || '(no text detected)'}
              </pre>
              <button
                onClick={runTranslation}
                disabled={translationRunning}
                style={{
                  width: '100%',
                  marginTop: 6,
                  padding: 7,
                  background: translationRunning ? '#94a3b8' : '#0369a1',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 6,
                  cursor: translationRunning ? 'wait' : 'pointer',
                  fontSize: 12,
                }}
              >
                {translationRunning
                  ? 'Translating…'
                  : `Translate to ${
                      TRANSLATION_TARGET_LANGUAGES.find(
                        (language) => language.code === translationConfig.targetLang
                      )?.label ?? translationConfig.targetLang
                    }`}
              </button>
              {translationError && (
                <p style={{ fontSize: 11, color: '#b91c1c', margin: '6px 0 0' }}>
                  Translation failed: {translationError}
                </p>
              )}
              {translatedText && (
                <pre
                  style={{
                    margin: '6px 0 0',
                    padding: 8,
                    fontSize: 13,
                    lineHeight: 1.4,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    background: '#eff6ff',
                    border: '1px solid #bfdbfe',
                    borderRadius: 4,
                    maxHeight: 140,
                    overflowY: 'auto',
                  }}
                >
                  {translatedText}
                </pre>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
