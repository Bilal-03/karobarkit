import { NextRequest } from 'next/server';

import {
  supportedCurrencyCodes,
  type SupportedCurrencyCode,
} from '@/domain/calculations/regulated-utilities';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isSupportedCurrency(value: string | null): value is SupportedCurrencyCode {
  return Boolean(value && supportedCurrencyCodes.includes(value as SupportedCurrencyCode));
}

function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value);
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 4_000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      next: { revalidate: 3600 },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as Record<string, unknown>;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchFrankfurterRate(from: SupportedCurrencyCode, to: SupportedCurrencyCode) {
  const body = await fetchJsonWithTimeout(`https://api.frankfurter.dev/v2/rate/${from}/${to}`);
  const rate = typeof body.rate === 'number' ? body.rate : Number(body.rate);
  if (!Number.isFinite(rate) || rate <= 0 || !isIsoDate(body.date)) {
    throw new Error('Unexpected Frankfurter response.');
  }
  return {
    rate: String(rate),
    quotedOn: body.date,
    source: 'Frankfurter (central banks)' as const,
    rateType: 'reference' as const,
    cacheState: 'not-cached' as const,
    sourceUrl: 'https://frankfurter.dev/',
  };
}

async function fetchOpenExchangeRate(from: SupportedCurrencyCode, to: SupportedCurrencyCode) {
  const body = await fetchJsonWithTimeout(`https://open.er-api.com/v6/latest/${from}`);
  const rates = body.rates && typeof body.rates === 'object' ? (body.rates as Record<string, unknown>) : null;
  const rawRate = rates?.[to];
  const rate = typeof rawRate === 'number' ? rawRate : Number(rawRate);
  if (body.result !== 'success' || !Number.isFinite(rate) || rate <= 0) {
    throw new Error('Unexpected ExchangeRate-API response.');
  }
  const parsedDate =
    typeof body.time_last_update_utc === 'string' ? new Date(body.time_last_update_utc) : null;
  const quotedOn =
    parsedDate && !Number.isNaN(parsedDate.getTime())
      ? parsedDate.toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);
  return {
    rate: String(rate),
    quotedOn,
    source: 'ExchangeRate-API' as const,
    rateType: 'reference' as const,
    cacheState: 'not-cached' as const,
    sourceUrl: 'https://open.er-api.com/',
  };
}

export async function GET(request: NextRequest) {
  const from = request.nextUrl.searchParams.get('from')?.toUpperCase() ?? null;
  const to = request.nextUrl.searchParams.get('to')?.toUpperCase() ?? null;
  if (!isSupportedCurrency(from) || !isSupportedCurrency(to)) {
    return Response.json(
      { ok: false, error: 'Unsupported currency pair.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  const today = new Date().toISOString().slice(0, 10);
  if (from === to) {
    return Response.json(
      {
        ok: true,
        rate: '1',
        quotedOn: today,
        source: 'Frankfurter (central banks)',
        rateType: 'reference',
        cacheState: 'not-cached',
        sourceUrl: 'https://frankfurter.dev/',
      },
      { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } },
    );
  }

  try {
    const quote = await fetchFrankfurterRate(from, to);
    return Response.json(
      { ok: true, ...quote },
      { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } },
    );
  } catch {
    try {
      const fallback = await fetchOpenExchangeRate(from, to);
      return Response.json(
        { ok: true, ...fallback },
        { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } },
      );
    } catch {
      return Response.json(
        { ok: false, error: 'Live exchange rates are temporarily unavailable.' },
        { status: 502, headers: { 'Cache-Control': 'no-store' } },
      );
    }
  }
}
