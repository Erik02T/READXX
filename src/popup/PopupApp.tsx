import { useState, useEffect } from 'react';

export default function PopupApp() {
  const [status, setStatus] = useState('Ready');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  useEffect(() => {
    chrome.storage.local.get('lastCapturedRegion', (result) => {
      const region = result.lastCapturedRegion as { dataUrl?: string } | undefined;
      if (region?.dataUrl) {
        setCapturedImage(region.dataUrl);
        setStatus('Region captured');
      }
    });
  }, []);

  const startSelection = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab.id === undefined) return;
    chrome.tabs.sendMessage(tab.id, { type: 'START_SELECTION' });
    window.close();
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