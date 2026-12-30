import { useState, useEffect } from 'react';
import type { StartSelectionResponse } from '../shared/messages';
import type { FlowStatusRecord } from '../shared/types';

export default function PopupApp() {
  const [status, setStatus] = useState('Ready');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  useEffect(() => {
    const refreshCaptureState = () => {
      chrome.storage.local.get(
        ['lastCapturedRegion', 'lastCaptureStatus', 'lastFlowState'],
        (result) => {
          const region = result.lastCapturedRegion as { dataUrl?: string } | undefined;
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

          const hasNewerFlowOutcome =
            flowState !== undefined &&
            flowState.updatedAt > (captureStatus?.capturedAt ?? 0);

          if (hasNewerFlowOutcome) {
            if (flowState.outcome === 'error') {
              setCapturedImage(null);
            } else if (region?.dataUrl) {
              setCapturedImage(region.dataUrl);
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
            } else if (region?.dataUrl) {
              setCapturedImage(region.dataUrl);
            }
            const prefix = captureStatus.rejected ? 'Selection rejected' : 'Capture failed';
            setStatus(
              captureStatus.error ? `${prefix}: ${captureStatus.error}` : prefix
            );
          } else if (region?.dataUrl) {
            setCapturedImage(region.dataUrl);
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

  return (
    <div style={{ width: 260, padding: 12, fontFamily: 'sans-serif' }}>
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
        </div>
      )}
    </div>
  );
}