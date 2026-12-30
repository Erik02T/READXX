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
import type { StartSelectionResponse } from '../shared/messages';
import type { FlowStatusRecord } from '../shared/types';

type OrientationChoice = 'auto' | OcrOrientation;

interface OcrRunMeta {
  preprocessMode: OcrPreprocessMode;
  scale: number;
  inverted: boolean;
  resolvedOrientation: OcrOrientation;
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
  const ocrEngineRef = useRef<OcrEngine | null>(null);

  useEffect(() => {
    chrome.storage.local.get('mangaSettings', (result) => {
      const preferVertical = (
        result.mangaSettings as { ocrPreferVertical?: boolean } | undefined
      )?.ocrPreferVertical;
      if (typeof preferVertical === 'boolean') {
        setOrientationChoice(preferVertical ? 'vertical' : 'horizontal');
      }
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
      window.close();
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

  const selectStyle = {
    flex: 1,
    fontSize: 11,
    padding: '4px 6px',
    borderRadius: 4,
    border: '1px solid #cbd5e1',
    background: '#fff',
    color: '#0f172a',
  } as const;

  return (
    <div style={{ width: 290, padding: 12, fontFamily: 'sans-serif' }}>
      <h1 style={{ fontSize: 16, margin: '0 0 8px' }}>Manga Translator</h1>
      <p style={{ fontSize: 12, color: '#666', margin: '0 0 12px' }}>{status}</p>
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
            </div>
          )}
        </div>
      )}
    </div>
  );
}
