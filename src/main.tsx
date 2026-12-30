import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { dispatchClientApi } from './services/supabaseApiBridge.ts';
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx';

export const AUTH_TOKEN_STORAGE_KEY = 'trct_mis_token';

// In-memory session token holder (kept for compatibility; auth uses Supabase session)
let inMemoryAuthToken: string | null = null;

export function setInMemoryAuthToken(token: string | null | undefined): void {
  const clean = typeof token === 'string' ? token.trim() : '';
  inMemoryAuthToken = clean || null;
}

export function getInMemoryAuthToken(): string | null {
  return inMemoryAuthToken;
}

// Intercept same-origin /api/* calls and resolve directly via @supabase/supabase-js
const nativeFetch = window.fetch.bind(window);

export const apiFetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;

  let isSameOriginApi = false;
  if (url.startsWith(window.location.origin)) {
    try {
      isSameOriginApi = new URL(url).pathname.startsWith('/api');
    } catch {
      isSameOriginApi = false;
    }
  }

  const isApiRequest = url.startsWith('/api/') || url === '/api' || isSameOriginApi;

  if (!isApiRequest) {
    return nativeFetch(input, init);
  }

  if (new URL(url, window.location.origin).pathname.startsWith('/api/smart-supervision/')) {
    return nativeFetch(input, init);
  }

  return dispatchClientApi(url, init);
};

// Safely install global fetch wrapper without crashing when Window.fetch is a getter-only property
try {
  const desc = Object.getOwnPropertyDescriptor(window, 'fetch');
  if (!desc || desc.configurable) {
    Object.defineProperty(window, 'fetch', {
      value: apiFetch,
      writable: true,
      configurable: true,
      enumerable: true
    });
  } else if (desc.writable) {
    window.fetch = apiFetch;
  }
} catch {
  try {
    Object.defineProperty(globalThis, 'fetch', {
      value: apiFetch,
      writable: true,
      configurable: true,
      enumerable: true
    });
  } catch {
    // Fallback gracefully without throwing if environment forbids overriding global fetch
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary scope="root">
    <App />
  </AppErrorBoundary>
);
