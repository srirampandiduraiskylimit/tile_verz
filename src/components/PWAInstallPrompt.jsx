import React, { useState, useEffect } from 'react';
import { Download, X, Sparkles } from 'lucide-react';

export default function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    // Check if already in standalone mode
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (isStandalone) return;

    // Check if user previously dismissed in this session
    if (sessionStorage.getItem('tv_pwa_dismissed')) {
      setIsDismissed(true);
    }

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      window.deferredPwaPrompt = e;
      setIsInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    // If window already caught the prompt in index.html
    if (window.deferredPwaPrompt) {
      setDeferredPrompt(window.deferredPwaPrompt);
      setIsInstallable(true);
    }

    const handleAppInstalled = () => {
      setIsInstallable(false);
      setDeferredPrompt(null);
      window.deferredPwaPrompt = null;
    };

    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    const promptEvent = deferredPrompt || window.deferredPwaPrompt;
    if (!promptEvent) {
      if (typeof window.triggerInstallPrompt === 'function') {
        window.triggerInstallPrompt();
      }
      return;
    }

    try {
      promptEvent.prompt();
      const choiceResult = await promptEvent.userChoice;
      if (choiceResult && choiceResult.outcome === 'accepted') {
        setIsInstallable(false);
      }
      setDeferredPrompt(null);
      window.deferredPwaPrompt = null;
    } catch (err) {
      console.warn('Installation error:', err);
    }
  };

  const handleDismiss = () => {
    setIsDismissed(true);
    sessionStorage.setItem('tv_pwa_dismissed', 'true');
  };

  if (!isInstallable || isDismissed) {
    return null;
  }

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '24px',
        right: '24px',
        zIndex: 9999,
        background: 'rgba(255, 255, 255, 0.98)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(226, 232, 240, 0.9)',
        borderRadius: '16px',
        boxShadow: '0 20px 40px -15px rgba(15, 23, 42, 0.2), 0 0 0 1px rgba(0,0,0,0.04)',
        padding: '16px 20px',
        maxWidth: '380px',
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        animation: 'slideUp 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
        fontFamily: "'DM Sans', -apple-system, sans-serif",
      }}
    >
      <img
        src="/logo192.png"
        alt="Tileverz Icon"
        style={{
          width: '46px',
          height: '46px',
          borderRadius: '10px',
          objectFit: 'contain',
          border: '1px solid #f1f5f9',
          boxShadow: '0 4px 10px rgba(0,0,0,0.06)'
        }}
      />

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
          <strong style={{ color: '#0f172a', fontSize: '0.94rem', fontWeight: 800 }}>
            Install Tileverz
          </strong>
          <span style={{
            background: '#fee2e2',
            color: '#b91c1c',
            fontSize: '0.68rem',
            fontWeight: 800,
            padding: '2px 6px',
            borderRadius: '6px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '3px'
          }}>
            <Sparkles size={10} /> App
          </span>
        </div>
        <p style={{ margin: 0, color: '#64748b', fontSize: '0.8rem', lineHeight: 1.3 }}>
          Install for full-screen 3D room visualization and fast performance.
        </p>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
        <button
          onClick={handleInstallClick}
          style={{
            background: 'linear-gradient(135deg, #b91c1c 0%, #dc2626 100%)',
            color: '#ffffff',
            border: 'none',
            borderRadius: '9px',
            padding: '8px 14px',
            fontSize: '0.82rem',
            fontWeight: 800,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            boxShadow: '0 4px 12px rgba(185, 28, 28, 0.3)',
            transition: 'all 0.15s ease'
          }}
        >
          <Download size={14} /> Install
        </button>

        <button
          onClick={handleDismiss}
          aria-label="Close"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#94a3b8',
            cursor: 'pointer',
            padding: '4px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '6px'
          }}
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
