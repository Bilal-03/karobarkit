import type { CurrencyQuote, SupportedCurrencyCode } from '@/domain/calculations/regulated-utilities';

export async function fetchEcbReferenceQuote(
  fromCurrency: SupportedCurrencyCode,
  toCurrency: SupportedCurrencyCode,
  today = new Date().toISOString().slice(0, 10),
): Promise<CurrencyQuote> {
  if (fromCurrency === toCurrency) {
    return {
      rate: '1',
      quotedOn: today,
      source: 'ECB reference',
      rateType: 'reference',
      cacheState: 'not-cached',
      sourceUrl:
        'https://data.ecb.europa.eu/key-figures/ecb-interest-rates-and-exchange-rates/exchange-rates',
    };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(
      `/api/fx-rate?from=${encodeURIComponent(fromCurrency)}&to=${encodeURIComponent(toCurrency)}`,
      { signal: controller.signal, headers: { Accept: 'application/json' } },
    );
    const body = (await response.json().catch(() => null)) as
      | (CurrencyQuote & { ok: true })
      | { ok: false; error?: string }
      | null;
    if (!response.ok || !body || !body.ok) {
      throw new Error(
        (body && 'error' in body && body.error) || `Exchange rate lookup failed (HTTP ${response.status}).`,
      );
    }
    return {
      rate: body.rate,
      quotedOn: body.quotedOn,
      source: body.source,
      rateType: body.rateType,
      cacheState: body.cacheState,
      sourceUrl: body.sourceUrl,
    };
  } catch (error) {
    if (error instanceof Error && (error.name === 'AbortError' || /abort/i.test(error.message))) {
      throw new Error('The ECB exchange-rate service took too long to respond.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
