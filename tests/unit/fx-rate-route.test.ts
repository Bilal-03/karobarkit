import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

import { GET } from '@/app/api/fx-rate/route';

afterEach(() => vi.unstubAllGlobals());

describe('/api/fx-rate proxy route', () => {
  it('rejects unsupported currencies with 400', async () => {
    const req = new NextRequest('http://localhost/api/fx-rate?from=INR&to=XXX');
    const res = await GET(req);
    expect(res.status).toBe(400);
  });

  it('returns rate 1 for identical currencies without hitting upstream APIs', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const req = new NextRequest('http://localhost/api/fx-rate?from=INR&to=INR');
    const res = await GET(req);
    const body = (await res.json()) as { ok: boolean; rate: string };
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ ok: true, rate: '1' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns a live reference rate from Frankfurter v2', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(async (url) => {
        expect(String(url)).toBe('https://api.frankfurter.dev/v2/rate/INR/USD');
        return new Response(JSON.stringify({ date: '2026-12-26', base: 'INR', quote: 'USD', rate: 0.0108 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }),
    );
    const res = await GET(new NextRequest('http://localhost/api/fx-rate?from=INR&to=USD'));
    const body = (await res.json()) as {
      ok: boolean;
      rate: string;
      quotedOn: string;
      source: string;
      sourceUrl: string;
    };
    expect(res.status).toBe(200);
    expect(body).toMatchObject({
      ok: true,
      rate: '0.0108',
      quotedOn: '2026-12-26',
      source: 'Frankfurter (central banks)',
      sourceUrl: 'https://frankfurter.dev/',
    });
  });

  it('falls back to ExchangeRate-API when Frankfurter fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(async (url) => {
        if (String(url).includes('frankfurter.dev')) {
          return new Response('timeout', { status: 504 });
        }
        return new Response(
          JSON.stringify({
            result: 'success',
            time_last_update_utc: 'Sat, 26 Dec 2026 00:02:31 +0000',
            rates: { AED: 0.039512 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }),
    );
    const res = await GET(new NextRequest('http://localhost/api/fx-rate?from=INR&to=AED'));
    const body = (await res.json()) as { ok: boolean; rate: string; quotedOn: string; source: string };
    expect(res.status).toBe(200);
    expect(body).toMatchObject({
      ok: true,
      rate: '0.039512',
      quotedOn: '2026-12-26',
      source: 'ExchangeRate-API',
    });
  });

  it('returns 502 cleanly when both providers fail', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(async () => new Response('down', { status: 503 })),
    );
    const res = await GET(new NextRequest('http://localhost/api/fx-rate?from=INR&to=USD'));
    expect(res.status).toBe(502);
    const body = (await res.json()) as { ok: boolean; error: string };
    expect(body.ok).toBe(false);
    expect(body.error).toContain('temporarily unavailable');
  });
});
