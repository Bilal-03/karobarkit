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

  it('returns rate 1 for identical currencies without hitting ECB', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const req = new NextRequest('http://localhost/api/fx-rate?from=INR&to=INR');
    const res = await GET(req);
    const body = (await res.json()) as { ok: boolean; rate: string };
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ ok: true, rate: '1' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('picks the newest common ECB observation date for both currencies', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-30T04:00:00Z'));
    try {
      const csv = (rows: string) => `TIME_PERIOD,OBS_VALUE\n${rows}`;
      vi.stubGlobal(
        'fetch',
        vi.fn(
          async (url: string | URL) =>
            new Response(
              String(url).includes('.INR.')
                ? csv('2026-10-28,92\n2026-10-29,93')
                : csv('2026-10-28,1.08\n2026-10-30,1.09'),
              { status: 200 },
            ),
        ),
      );
      const res = await GET(new NextRequest('http://localhost/api/fx-rate?from=INR&to=USD'));
      const body = (await res.json()) as { ok: boolean; quotedOn: string; rate: string };
      expect(res.status).toBe(200);
      expect(body.ok).toBe(true);
      expect(body.quotedOn).toBe('2026-10-28');
      expect(Number(body.rate)).toBeCloseTo(1.08 / 92);
    } finally {
      vi.useRealTimers();
    }
  });

  it('returns 502 cleanly when ECB has no common observation date', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-30T04:00:00Z'));
    try {
      vi.stubGlobal(
        'fetch',
        vi.fn(
          async (url: string | URL) =>
            new Response(
              String(url).includes('.INR.')
                ? 'TIME_PERIOD,OBS_VALUE\n2026-10-28,92'
                : 'TIME_PERIOD,OBS_VALUE\n2026-10-29,1.09',
              { status: 200 },
            ),
        ),
      );
      const res = await GET(new NextRequest('http://localhost/api/fx-rate?from=INR&to=USD'));
      expect(res.status).toBe(502);
    } finally {
      vi.useRealTimers();
    }
  });
});
