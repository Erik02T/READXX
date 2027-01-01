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
import { isTranslationStreamEvent } from '../shared/messages';
import { getSettings, saveSettings } from '../shared/storage';
import type { FlowStatusRecord, TranslationConfig } from '../shared/types';
import { TRANSLATION_TARGET_LANGUAGES } from '../shared/translationLanguages';
import { copyTextToClipboard } from '../shared/clipboard';
import './Popup.css';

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
  const [pagePanelEnabled, setPagePanelEnabled] = useState(true);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const [ocrMeta, setOcrMeta] = useState<OcrRunMeta | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [translationRunning, setTranslationRunning] = useState(false);
  const [furiganaText, setFuriganaText] = useState<string | null>(null);
  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [translationConfig, setTranslationConfig] = useState<
    Omit<TranslationConfig, 'apiKey'>
  >({
    endpoint: 'http://127.0.0.1:31415/v1',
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
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<
    'home' | 'capture' | 'ocr' | 'translation' | 'settings'
  >('home');
  const ocrEngineRef = useRef<OcrEngine | null>(null);
  const translationConfigRef = useRef<
    Omit<TranslationConfig, 'apiKey'>
  >({
    endpoint: 'http://127.0.0.1:31415/v1',
    model: 'gpt-4o-mini',
    targetLang: 'pt-BR',
  });

  useEffect(() => {
    translationConfigRef.current = translationConfig;
  }, [translationConfig]);

  useEffect(() => {
    getSettings()
      .then((settings) => {
        setTranslationConfig({
          endpoint: settings.translation.endpoint,
          model: settings.translation.model,
          targetLang: settings.translation.targetLang,
        });
        setHasSavedApiKey(Boolean(settings.translation.apiKey));
        setOrientationChoice(settings.ocr.orientation);
        setPreprocessMode(settings.ocr.preprocessMode);
        setPagePanelEnabled(settings.display.pagePanelEnabled);
      })
      .catch(() => {
        setSettingsMessage('Could not load saved settings.');
      });

    const handleRecognizedTextUpdate = (message: unknown) => {
      if (
        !message ||
        typeof message !== 'object' ||
        (message as { type?: unknown }).type !== 'UPDATE_RECOGNIZED_TEXT'
      ) {
        return;
      }
      const text = (message as { text?: unknown }).text;
      if (typeof text !== 'string') return;

      setOcrResult((current) =>
        current ? { ...current, text } : current
      );
      setTranslatedText(null);
      setFuriganaText(null);
      setTranslationError(null);
      // No SHOW_RESULTS echo here: this update is usually mirrored FROM the
      // page modal (UPDATE_RECOGNIZED_TEXT), which already displays the text.
      // Echoing would clobber the modal's language select and clear its
      // furigana/translation view. Popup-originated edits mirror themselves
      // via showResultsOnPage in the textarea onChange below.
    };
    const handleTranslationResult = (message: unknown) => {
      if (
        !message ||
        typeof message !== 'object' ||
        (message as { type?: unknown }).type !== 'TRANSLATION_RESULT_EVENT' ||
        !isTranslationStreamEvent((message as { event?: unknown }).event)
      ) {
        return;
      }

      const event = (message as { event: TranslationStreamEvent }).event;
      if (event.type === 'FURIGANA_COMPLETE') {
        setFuriganaText(event.furiganaText);
      } else if (event.type === 'TRANSLATION_CHUNK') {
        setTranslatedText((current) => `${current ?? ''}${event.text}`);
      } else if (event.type === 'TRANSLATION_COMPLETE') {
        setTranslatedText(event.translatedText);
        setTranslationRunning(false);
      } else if (event.type === 'TRANSLATION_ERROR') {
        setTranslationError(event.error);
        setTranslationRunning(false);
      }
    };
    chrome.runtime.onMessage.addListener(handleRecognizedTextUpdate);
    chrome.runtime.onMessage.addListener(handleTranslationResult);

    return () => {
      chrome.runtime.onMessage.removeListener(handleRecognizedTextUpdate);
      chrome.runtime.onMessage.removeListener(handleTranslationResult);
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
    setFuriganaText(null);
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

  const runTranslation = async () => {
    if (!ocrResult?.text || translationRunning) return;

    setTranslationRunning(true);
    setTranslatedText(null);
    setFuriganaText(null);
    setTranslationError(null);
    setActiveSection('translation');

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.id === undefined) {
        throw new Error('No active tab found.');
      }
      const response = await chrome.tabs.sendMessage(tab.id, {
        type: 'START_TRANSLATION',
        text: ocrResult.text,
        targetLang: translationConfig.targetLang,
      });
      if (
        !response ||
        typeof response !== 'object' ||
        (response as { ok?: unknown }).ok !== true
      ) {
        throw new Error(
          (response as { error?: string } | undefined)?.error === 'translation-already-running'
            ? 'A translation is already running in the floating panel.'
            : 'The translation could not be started on this page.'
        );
      }
    } catch {
      setTranslationRunning(false);
      setTranslationError('The translation request failed.');
      void showResultsOnPage({
        originalText: ocrResult.text,
        furiganaText: '',
        translatedText: '',
        targetLang: translationConfig.targetLang,
        status: 'error',
        error: 'The translation request failed or this page does not support the floating panel.',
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

  const saveOcrPreferences = async (
    next: { orientation: OcrOrientation | 'auto'; preprocessMode: OcrPreprocessMode }
  ) => {
    setSettingsMessage(null);
    try {
      await saveSettings({ ocr: next });
      setSettingsMessage('OCR preferences saved locally.');
    } catch {
      setSettingsMessage('Could not save OCR preferences.');
    }
  };

  const updatePagePanelEnabled = async (enabled: boolean) => {
    setSettingsSaving(true);
    setSettingsMessage(null);
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'SET_PAGE_PANEL_ENABLED',
        enabled,
      });
      if (!response || response.ok !== true) {
        throw new Error('Could not update page panel setting.');
      }
      setPagePanelEnabled(enabled);
      setSettingsMessage(
        enabled ? 'Page panel enabled on open pages.' : 'Page panel disabled on open pages.'
      );
    } catch {
      setSettingsMessage('Could not save the page panel preference.');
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

  const copyText = async (text: string, kind: 'original' | 'tradução') => {
    const clipboard = navigator.clipboard
      ? { writeText: (value: string) => navigator.clipboard.writeText(value) }
      : undefined;
    const copied = await copyTextToClipboard(
      text,
      clipboard,
      () => {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.documentElement.appendChild(textarea);
        textarea.select();
        try {
          return document.execCommand('copy');
        } finally {
          textarea.remove();
        }
      }
    );
    setCopyMessage(
      copied
        ? `Texto ${kind} copiado.`
        : !text
          ? `Nada para copiar no texto ${kind}.`
          : `Não foi possível copiar o texto ${kind}.`
    );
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

  const navItems = [
    { id: 'home' as const, label: 'Início', icon: '⌂' },
    { id: 'capture' as const, label: 'Captura', icon: '▧' },
    { id: 'ocr' as const, label: 'OCR', icon: '◫' },
    { id: 'translation' as const, label: 'Tradução', icon: '▷' },
    { id: 'settings' as const, label: 'Configurações', icon: '⚙' },
  ];

  return (
    <div className="popup-shell">
      <aside className="popup-sidebar" aria-label="Navegação principal">
        <div className="sidebar-mark" aria-hidden="true">M</div>
        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sidebar-button${activeSection === item.id ? ' active' : ''}`}
              onClick={() => setActiveSection(item.id)}
              aria-label={item.label}
              title={item.label}
            >
              <span aria-hidden="true">{item.icon}</span>
            </button>
          ))}
        </nav>
      </aside>

      <main className="popup-main">
        {activeSection === 'home' && (
          <>
            <header className="popup-header">
              <div>
                <p className="eyebrow">Manga Translator</p>
                <h1>Painel principal</h1>
              </div>
              <span className={`status-pill${capturedImage ? ' ready' : ''}`}>
                {capturedImage ? 'Capturado' : 'Aguardando'}
              </span>
            </header>
            <section className="welcome-card">
              <div>
                <p className="card-kicker">Fluxo rápido</p>
                <h2>Selecione, reconheça e traduza</h2>
                <p>{status}</p>
              </div>
              <button type="button" className="primary-button" onClick={startSelection}>
                Selecionar região
              </button>
            </section>
            <div className="step-grid">
              <button type="button" className="step-card" onClick={() => setActiveSection('capture')}>
                <span>01</span><strong>Captura</strong><small>{capturedImage ? 'Imagem pronta' : 'Selecionar página'}</small>
              </button>
              <button type="button" className="step-card" onClick={() => setActiveSection('ocr')}>
                <span>02</span><strong>OCR</strong><small>{ocrResult ? `${ocrResult.text.length} caracteres` : 'Reconhecer texto'}</small>
              </button>
              <button type="button" className="step-card" onClick={() => setActiveSection('translation')}>
                <span>03</span><strong>Tradução</strong><small>{translatedText ? 'Resultado disponível' : 'Traduzir texto'}</small>
              </button>
            </div>
          </>
        )}

        {activeSection === 'capture' && (
          <>
            <header className="popup-header">
              <div><p className="eyebrow">Fluxo 01</p><h1>Captura</h1></div>
            </header>
            <section className="panel-card">
              <div className="capture-preview">
                {capturedImage ? (
                  <img src={capturedImage} alt="Região capturada" />
                ) : (
                  <div className="capture-empty"><span>▧</span><p>Selecione uma região na página</p></div>
                )}
              </div>
              <button type="button" className="primary-button" onClick={startSelection}>
                {capturedImage ? 'Selecionar nova região' : 'Selecionar região'}
              </button>
              {capturedSize && (
                <p className="capture-meta">{capturedSize.width} × {capturedSize.height} px</p>
              )}
            </section>
          </>
        )}

        {activeSection === 'ocr' && (
          <>
            <header className="popup-header">
              <div><p className="eyebrow">Fluxo 02</p><h1>Reconhecimento</h1></div>
            </header>
            {capturedImage ? (
              <div className="settings-content">
                <section className="setting-block">
                  <div className="setting-heading"><strong>Orientação</strong><span>Reconhecimento japonês</span></div>
                  <div className="segmented-control">
                    {(['vertical', 'horizontal', 'auto'] as const).map((option) => (
                      <button
                        key={option}
                        type="button"
                        className={orientationChoice === option ? 'selected' : ''}
                        onClick={() => {
                          setOrientationChoice(option);
                          void saveOcrPreferences({ orientation: option, preprocessMode });
                        }}
                        disabled={ocrRunning}
                      >
                        {option === 'vertical' ? 'Vertical' : option === 'horizontal' ? 'Horizontal' : 'Auto'}
                      </button>
                    ))}
                  </div>
                </section>
                <section className="setting-block">
                  <div className="setting-heading"><strong>Pré-processamento</strong><span>Melhorar contraste da imagem</span></div>
                  <div className="segmented-control">
                    {(['contrast', 'binarize', 'none'] as const).map((option) => (
                      <button
                        key={option}
                        type="button"
                        className={preprocessMode === option ? 'selected' : ''}
                        onClick={() => {
                          setPreprocessMode(option);
                          void saveOcrPreferences({ orientation: orientationChoice, preprocessMode: option });
                        }}
                        disabled={ocrRunning}
                      >
                        {option === 'contrast' ? 'Contraste' : option === 'binarize' ? 'Binarizar' : 'Original'}
                      </button>
                    ))}
                  </div>
                </section>
                {settingsMessage && <p className="notice" role="status">{settingsMessage}</p>}
                <button type="button" className="primary-button full-button" onClick={runOcr} disabled={ocrRunning}>
                  {ocrRunning ? 'Executando OCR…' : 'Executar OCR'}
                </button>
                {ocrProgress && <p className="notice">{ocrProgress}</p>}
                {ocrError && <p className="notice error">{ocrError}</p>}
                {ocrResult && (
                  <section className="text-card">
                    <div className="text-card-heading">
                      <div>
                        <strong>Texto original</strong>
                        <small>
                          {ocrResult.language} · {ocrResult.confidence.toFixed(0)}%
                          {ocrMeta
                            ? ` · ${ocrMeta.scale}x · ${ocrMeta.preprocessMode}${ocrMeta.inverted ? ' · invertida' : ''}`
                            : ''}
                        </small>
                      </div>
                      <button type="button" className="copy-button" onClick={() => void copyText(ocrResult.text, 'original')} disabled={!ocrResult.text}>Copiar</button>
                    </div>
                    <textarea
                      aria-label="Texto reconhecido"
                      value={ocrResult.text}
                      onChange={(event) => {
                        const text = event.target.value;
                        setOcrResult((current) => current ? { ...current, text } : current);
                        setTranslatedText(null);
                        setFuriganaText(null);
                        setTranslationError(null);
                        void showResultsOnPage({
                          originalText: text,
                          furiganaText: '',
                          translatedText: '',
                          targetLang: translationConfig.targetLang,
                          status: 'edited',
                        });
                      }}
                    />
                  </section>
                )}
                {copyMessage && <p className="notice" role="status">{copyMessage}</p>}
              </div>
            ) : (
              <section className="empty-card"><span>▧</span><h2>Nenhuma captura disponível</h2><p>Selecione uma região antes de executar o OCR.</p><button type="button" className="primary-button" onClick={() => setActiveSection('capture')}>Ir para captura</button></section>
            )}
          </>
        )}

        {activeSection === 'translation' && (
          <>
            <header className="popup-header">
              <div><p className="eyebrow">Fluxo 03</p><h1>Tradução</h1></div>
            </header>
            {ocrResult ? (
              <div className="settings-content">
                <section className="setting-block">
                  <div className="setting-heading"><strong>Idioma de destino</strong><span>Saída da tradução</span></div>
                  <select
                    className="full-select"
                    aria-label="Target language"
                    value={translationConfig.targetLang}
                    onChange={(event) => setTranslationConfig({ ...translationConfig, targetLang: event.target.value as TranslationConfig['targetLang'] })}
                  >
                    {TRANSLATION_TARGET_LANGUAGES.map((language) => (
                      <option key={language.code} value={language.code}>{language.label}</option>
                    ))}
                  </select>
                </section>
                <button type="button" className="primary-button full-button" onClick={runTranslation} disabled={translationRunning}>
                  {translationRunning ? 'Traduzindo…' : 'Traduzir texto'}
                </button>
                {translationError && <p className="notice error">{translationError}</p>}
                {furiganaText && <section className="text-card furigana-card"><div className="text-card-heading"><strong>Furigana automático</strong></div><pre>{furiganaText}</pre></section>}
                {translatedText && (
                  <section className="text-card translation-card">
                    <div className="text-card-heading"><strong>Tradução</strong><button type="button" className="copy-button" onClick={() => void copyText(translatedText, 'tradução')}>Copiar</button></div>
                    <pre>{translatedText}</pre>
                  </section>
                )}
                {copyMessage && <p className="notice" role="status">{copyMessage}</p>}
              </div>
            ) : (
              <section className="empty-card"><span>◫</span><h2>Texto não reconhecido</h2><p>Execute o OCR antes de iniciar a tradução.</p><button type="button" className="primary-button" onClick={() => setActiveSection('ocr')}>Ir para OCR</button></section>
            )}
          </>
        )}

        {activeSection === 'settings' && (
          <>
            <header className="popup-header">
              <div><p className="eyebrow">Preferências</p><h1>Configurações</h1></div>
              <span className={`status-pill${hasSavedApiKey ? ' ready' : ''}`}>{hasSavedApiKey ? 'Chave salva' : 'Sem chave'}</span>
            </header>
            <div className="settings-content">
              <section className="setting-block">
                <div className="setting-heading"><strong>Painel na página</strong><span>Mostrar ou ocultar em todas as páginas</span></div>
                <label className="preference-toggle">
                  <span>
                    <strong>Painel flutuante</strong>
                    <small>Exibir a barra e o painel de tradução nas páginas abertas</small>
                  </span>
                  <input
                    type="checkbox"
                    aria-label="Painel flutuante nas páginas"
                    checked={pagePanelEnabled}
                    onChange={(event) => void updatePagePanelEnabled(event.target.checked)}
                    disabled={settingsSaving}
                  />
                </label>
              </section>
              <section className="setting-block">
                <div className="setting-heading"><strong>Conexão da API</strong><span>Endpoint OpenAI-compatible</span></div>
                <label className="field-label">Local API endpoint<input aria-label="Local API endpoint" type="url" value={translationConfig.endpoint} onChange={(event) => setTranslationConfig({ ...translationConfig, endpoint: event.target.value })} /></label>
              </section>
              <section className="setting-block">
                <div className="setting-heading"><strong>Modelo</strong><span>Seleção para tradução</span></div>
                {availableModels.length > 0 ? (
                  <select
                    className="full-select"
                    aria-label="Model ID"
                    value={availableModels.includes(translationConfig.model) ? translationConfig.model : ''}
                    onChange={async (event) => {
                      const model = event.target.value;
                      setTranslationConfig({ ...translationConfig, model });
                      try {
                        const current = await getSettings();
                        await saveSettings({ translation: { ...current.translation, ...translationConfig, model, apiKey: apiKeyInput.trim() || current.translation.apiKey } });
                        setModelsMessage(`Selected model "${model}" and saved it locally.`);
                      } catch { setModelsMessage('Could not persist the selected model.'); }
                    }}
                  >
                    {!availableModels.includes(translationConfig.model) && <option value="" disabled>Selecione um modelo</option>}
                    {availableModels.map((model) => <option key={model} value={model}>{model}</option>)}
                  </select>
                ) : (
                  <label className="field-label">Model ID<input aria-label="Model ID" value={translationConfig.model} onChange={(event) => setTranslationConfig({ ...translationConfig, model: event.target.value })} /></label>
                )}
                <button type="button" className="secondary-button" onClick={discoverModels} disabled={modelsLoading || settingsSaving}>{modelsLoading ? 'Descobrindo…' : 'Descobrir modelos'}</button>
                {modelsMessage && <p className="notice">{modelsMessage}</p>}
              </section>
              <section className="setting-block">
                <div className="setting-heading"><strong>Acesso seguro</strong><span>A chave fica apenas no storage local</span></div>
                <label className="field-label">API key<input aria-label="API key" type="password" autoComplete="new-password" value={apiKeyInput} placeholder={hasSavedApiKey ? 'Salvar nova chave' : 'Inserir chave'} onChange={(event) => setApiKeyInput(event.target.value)} /></label>
              </section>
              <div className="settings-actions">
                {hasSavedApiKey && <button type="button" className="danger-button" onClick={removeSavedApiKey} disabled={settingsSaving}>Remover chave</button>}
                <button type="button" className="primary-button" onClick={saveTranslationSettings} disabled={settingsSaving}>{settingsSaving ? 'Salvando…' : 'Salvar configurações'}</button>
              </div>
              {settingsMessage && <p className="notice" role="status">{settingsMessage}</p>}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
