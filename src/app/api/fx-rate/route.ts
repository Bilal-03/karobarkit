import { NextRequest } from 'next/server';

import {
  supportedCurrencyCodes,
  type SupportedCurrencyCode,
} from '@/domain/calculations/regulated-utilities';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ECB_API_BASE = 'https://data-api.ecb.europa.eu/service/data/EXR/D';

function isSupportedCurrency(value: string | null): value is SupportedCurrencyCode {
  return Boolean(value && supportedCurrencyCodes.includes(value as SupportedCurrencyCode));
}

function parseEcbCsv(value: string, today: string) {
  const lines = value.trim().split(/\r?\n/u).filter(Boolean);
  if (lines.length < 2) throw new Error('The ECB response did not contain a reference quote.');
  const headers = lines[0]?.split(',').map((header) => header.trim()) ?? [];
  const valueIndex = headers.indexOf('OBS_VALUE');
  const dateIndex = headers.indexOf('TIME_PERIOD');
  if (valueIndex < 0 || dateIndex < 0) throw new Error('The ECB response format was not recognised.');
  const observations = lines
    .slice(1)
    .map((line) => line.split(',').map((item) => item.trim()))
    .map((row) => ({ rate: Number(row[valueIndex]), quotedOn: row[dateIndex] ?? '' }))
    .filter(
      (row) =>
        Number.isFinite(row.rate) &&
        row.rate > 0 &&
        /^\d{4}-\d{2}-\d{2}$/u.test(row.quotedOn) &&
        row.quotedOn <= today,
    );
  if (!observations.length) {
    throw new Error('The ECB response did not contain a valid dated quote.');
  }
  return observations;
}

async function fetchPerEuro(currency: SupportedCurrencyCode, today: string, signal: AbortSignal) {
  if (currency === 'EUR') return [{ rate: 1, quotedOn: today }];
  const start = new Date(`${today}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 10);
  const url = `${ECB_API_BASE}.${currency}.EUR.SP00.A?format=csvdata&startPeriod=${start
    .toISOString()
    .slice(0, 10)}&endPeriod=${today}`;
  const response = await fetch(url, {
    signal,
    headers: { Accept: 'text/csv' },
    next: { revalidate: 3600 },
  });
  if (!response.ok) throw new Error(`ECB quote request failed with HTTP ${response.status}.`);
  return parseEcbCsv(await response.text(), today);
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
        source: 'ECB reference',
        rateType: 'reference',
        cacheState: 'not-cached',
        sourceUrl:
          'https://data.ecb.europa.eu/key-figures/ecb-interest-rates-and-exchange-rates/exchange-rates',
      },
      { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } },
    );
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5_500);
  try {
    const [fromObs, toObs] = await Promise.all([
      fetchPerEuro(from, today, controller.signal),
      fetchPerEuro(to, today, controller.signal),
    ]);
    const sharedDates =
      from === 'EUR'
        ? toObs.map((item) => item.quotedOn)
        : to === 'EUR'
          ? fromObs.map((item) => item.quotedOn)
          : fromObs
              .map((item) => item.quotedOn)
              .filter((date) => toObs.some((item) => item.quotedOn === date));
    const quotedOn = sharedDates.sort().at(-1);
    if (!quotedOn) throw new Error('No common dated ECB observation was available.');
    const fromRate = from === 'EUR' ? 1 : fromObs.find((item) => item.quotedOn === quotedOn)?.rate;
    const toRate = to === 'EUR' ? 1 : toObs.find((item) => item.quotedOn === quotedOn)?.rate;
    if (!fromRate || !toRate) throw new Error('No common dated ECB observation was available.');
    return Response.json(
      {
        ok: true,
        rate: String(toRate / fromRate),
        quotedOn,
        source: 'ECB reference',
        rateType: 'reference',
        cacheState: 'cached',
        sourceUrl:
          'https://data.ecb.europa.eu/key-figures/ecb-interest-rates-and-exchange-rates/exchange-rates',
      },
      { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } },
    );
  } catch (error) {
    const isAbort = error instanceof Error && (error.name === 'AbortError' || /abort/i.test(error.message));
    const message = isAbort
      ? 'The ECB exchange-rate service took too long to respond.'
      : error instanceof Error
        ? error.message
        : 'The ECB reference quote is currently unavailable.';
    return Response.json(
      { ok: false, error: /[.!?]$/.test(message.trim()) ? message.trim() : `${message.trim()}.` },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    );
  } finally {
    clearTimeout(timeout);
  }
}
