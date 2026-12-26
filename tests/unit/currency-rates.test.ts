import { afterEach, expect, it, vi } from 'vitest';
import { fetchEcbReferenceQuote } from '@/lib/regulated/currency-rates';

afterEach(() => vi.unstubAllGlobals());

it('fetches exchange rates through the same-origin /api/fx-rate proxy', async () => {
  const fetchMock = vi.fn<typeof fetch>(
    async () =>
      new Response(
        JSON.stringify({
          ok: true,
          rate: '0.011739',
          quotedOn: '2026-10-28',
          source: 'ECB reference',
          rateType: 'reference',
          cacheState: 'cached',
          sourceUrl:
            'https://data.ecb.europa.eu/key-figures/ecb-interest-rates-and-exchange-rates/exchange-rates',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
  );
  vi.stubGlobal('fetch', fetchMock);
  const quote = await fetchEcbReferenceQuote('INR', 'USD', '2026-10-30');
  expect(String(fetchMock.mock.calls[0]?.[0])).toBe('/api/fx-rate?from=INR&to=USD');
  expect(quote.quotedOn).toBe('2026-10-28');
  expect(quote.rate).toBe('0.011739');
});

it('returns rate 1 for identical currencies without a network call', async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  const quote = await fetchEcbReferenceQuote('INR', 'INR', '2026-10-30');
  expect(quote.rate).toBe('1');
  expect(fetchMock).not.toHaveBeenCalled();
});

it('surfaces proxy errors cleanly', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(JSON.stringify({ ok: false, error: 'No common dated ECB observation was available.' }), {
          status: 502,
          headers: { 'content-type': 'application/json' },
        }),
    ),
  );
  await expect(fetchEcbReferenceQuote('INR', 'USD', '2026-10-30')).rejects.toThrow(
    'No common dated ECB observation was available.',
  );
});
