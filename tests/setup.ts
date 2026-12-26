import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

vi.mock('next/navigation', async () => {
  const actual = await vi.importActual<typeof import('next/navigation')>('next/navigation');
  return {
    ...actual,
    useRouter: () => ({
      back: vi.fn(),
      forward: vi.fn(),
      prefetch: vi.fn(),
      push: vi.fn(),
      refresh: vi.fn(),
      replace: vi.fn(),
    }),
  };
});

afterEach(() => cleanup());

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

Object.defineProperty(window, 'scrollTo', {
  configurable: true,
  writable: true,
  value: vi.fn(),
});

if (typeof globalThis.localStorage === 'undefined' || typeof globalThis.localStorage.clear !== 'function') {
  const store = new Map<string, string>();
  const proto = Object.getPrototypeOf(window.sessionStorage) ?? Storage.prototype;
  const memoryStorage = Object.create(proto) as Storage;
  Object.defineProperties(memoryStorage, {
    length: { configurable: true, get: () => store.size },
    clear: { configurable: true, value: () => store.clear() },
    getItem: { configurable: true, value: (key: string) => store.get(key) ?? null },
    key: { configurable: true, value: (index: number) => [...store.keys()][index] ?? null },
    removeItem: { configurable: true, value: (key: string) => store.delete(key) },
    setItem: {
      configurable: true,
      value: (key: string, value: string) => {
        store.set(key, String(value));
      },
    },
  });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: memoryStorage });
  Object.defineProperty(window, 'localStorage', { configurable: true, value: memoryStorage });
}
