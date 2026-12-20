import { useEffect, useState } from 'react';

interface FloodConnectRuntimeConfig {
  googleMapsApiKey?: string;
}

declare global {
  interface Window {
    __FLOODCONNECT_RUNTIME_CONFIG__?: FloodConnectRuntimeConfig;
  }
}

let cachedRuntimeKey: string | null = null;
let inflightRequest: Promise<string> | null = null;

function readSyncMapsApiKey(): string {
  const buildTimeKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  if (buildTimeKey) return buildTimeKey;

  if (typeof window !== 'undefined') {
    const injectedKey = (window.__FLOODCONNECT_RUNTIME_CONFIG__?.googleMapsApiKey || '').trim();
    if (injectedKey) return injectedKey;
  }

  if (cachedRuntimeKey) return cachedRuntimeKey;
  return '';
}

async function fetchRuntimeMapsApiKey(): Promise<string> {
  if (cachedRuntimeKey !== null) {
    return cachedRuntimeKey;
  }

  if (!inflightRequest) {
    inflightRequest = fetch('/api/maps-config', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return '';
        const data = (await res.json()) as { apiKey?: string };
        return typeof data?.apiKey === 'string' ? data.apiKey.trim() : '';
      })
      .catch(() => '')
      .then((key) => {
        cachedRuntimeKey = key;
        inflightRequest = null;
        return key;
      });
  }

  return inflightRequest;
}

/**
 * Resolves the Google Maps Platform API key from Vite build-time env,
 * server-injected runtime config, or the live /api/maps-config endpoint
 * so maps work reliably in both Vite dev middleware and production builds
 * where secrets are injected at server runtime.
 */
export function useGoogleMapsApiKey() {
  const initialKey = readSyncMapsApiKey();
  const [apiKey, setApiKey] = useState<string>(initialKey);
  const [loading, setLoading] = useState<boolean>(!initialKey && cachedRuntimeKey === null);

  useEffect(() => {
    if (apiKey) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetchRuntimeMapsApiKey().then((resolvedKey) => {
      if (cancelled) return;
      if (resolvedKey) {
        setApiKey(resolvedKey);
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [apiKey]);

  return { apiKey, loading };
}
