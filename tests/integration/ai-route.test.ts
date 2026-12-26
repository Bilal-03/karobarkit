import { afterEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/ai/assist/route';
import { GET as GET_STATUS } from '@/app/api/ai/status/route';
import { recordAIProviderFailure, resetAIAccessBucketsForTests } from '@/domain/ai/limits';

describe('Phase 6 AI gateway route', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetAIAccessBucketsForTests();
    delete process.env.AI_PROVIDER;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GROQ_API_KEY;
    delete process.env.GROQ_MODEL;
    delete process.env.AI_RATE_LIMIT_PER_WINDOW;
  });

  it('requires explicit consent and returns a safe deterministic fallback without a provider key', async () => {
    const response = await POST(
      new Request('http://localhost/api/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          assistant: 'business-name',
          input: { businessType: 'Snack delivery' },
          consent: false,
        }),
        headers: { 'content-type': 'application/json' },
      }),
    );
    expect(response.status).toBe(400);

    const fallbackResponse = await POST(
      new Request('http://localhost/api/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          assistant: 'business-name',
          input: {
            businessType: 'Snack delivery',
            location: 'Pune',
            language: 'english',
            tone: 'modern',
            keywords: 'fresh',
            avoid: '',
          },
          consent: true,
        }),
        headers: { 'content-type': 'application/json' },
      }),
    );
    expect(fallbackResponse.status).toBe(200);
    const body = (await fallbackResponse.json()) as {
      ok: boolean;
      result: { provider: string; warnings: string[] };
    };
    expect(body.ok).toBe(true);
    expect(body.result.provider).toBe('deterministic-fallback');
    expect(body.result.warnings.join(' ')).toContain('No Gemini or Groq');
  });

  it('uses a configured Groq-compatible provider only through the server route and validates the draft', async () => {
    process.env.AI_PROVIDER = 'groq';
    process.env.GROQ_API_KEY = 'server-only-test-key';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const request = JSON.parse(String(init?.body)) as {
          model: string;
          reasoning_effort?: string;
          response_format: { type: string };
          messages: Array<{ role: string; content: string }>;
        };
        expect(request.model).toBe('openai/gpt-oss-20b');
        expect(request.reasoning_effort).toBe('low');
        expect(request.response_format.type).toBe('json_schema');
        expect(request.messages[0]?.role).toBe('system');
        expect(request.messages[1]?.content).toContain('userFacts');
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    title: 'A reviewed wording draft',
                    summary: 'Based on supplied facts.',
                    suggestions: ['Fresh Pune', 'Snack Mitra', 'Local Bites'],
                    sections: [{ heading: 'Next step', body: 'Run a small customer test.' }],
                    warnings: [],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }),
    );

    const response = await POST(
      new Request('http://localhost/api/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          assistant: 'business-name',
          input: {
            businessType: 'Snack delivery',
            location: 'Pune',
            language: 'english',
            tone: 'modern',
            keywords: 'fresh',
            avoid: '',
          },
          consent: true,
        }),
        headers: { 'content-type': 'application/json' },
      }),
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as { result: { provider: string; title: string } };
    expect(body.result.provider).toBe('groq');
    expect(body.result.title).toBe('A first naming shortlist');
  });

  it('rejects confidential financial identifiers before any provider call', async () => {
    process.env.GROQ_API_KEY = 'server-only-test-key';
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await POST(
      new Request('http://localhost/api/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          assistant: 'business-name',
          input: {
            businessType: 'Snack delivery',
            location: 'Pune',
            language: 'english',
            tone: 'modern',
            keywords: 'Aadhaar 1234 5678 9012',
            avoid: '',
          },
          consent: true,
        }),
        headers: { 'content-type': 'application/json' },
      }),
    );
    expect(response.status).toBe(422);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports provider mode without exposing keys', async () => {
    process.env.GROQ_API_KEY = 'server-only-test-key';
    process.env.GROQ_MODEL = 'openai/gpt-oss-20b';
    const response = await GET_STATUS();
    expect(response.status).toBe(200);
    const body = (await response.json()) as { mode: string; providers: Array<{ model: string }> };
    expect(body.mode).toBe('groq');
    expect(body.providers[0]?.model).toBe('openai/gpt-oss-20b');
    expect(JSON.stringify(body)).not.toContain('server-only-test-key');
  });

  it('labels an open provider circuit without claiming a provider attempt', async () => {
    process.env.AI_PROVIDER = 'groq';
    process.env.GROQ_API_KEY = 'server-only-test-key';
    recordAIProviderFailure('groq');
    recordAIProviderFailure('groq');
    recordAIProviderFailure('groq');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await POST(
      new Request('http://localhost/api/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          assistant: 'business-name',
          input: {
            businessType: 'Snack delivery',
            location: 'Pune',
            language: 'english',
            tone: 'modern',
            keywords: 'fresh',
            avoid: '',
          },
          consent: true,
        }),
        headers: { 'content-type': 'application/json' },
      }),
    );
    const body = (await response.json()) as {
      providerAttempted: boolean;
      fallbackReason: string;
      result: { provider: string };
    };
    expect(response.status).toBe(200);
    expect(body.providerAttempted).toBe(false);
    expect(body.fallbackReason).toBe('provider-circuit-open');
    expect(body.result.provider).toBe('deterministic-fallback');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['timeout', 'provider-timeout'],
    ['rate-limit', 'provider-rate-limited'],
    ['malformed', 'invalid-provider-output'],
  ] as const)('classifies a mocked %s provider response', async (scenario, expectedReason) => {
    process.env.AI_PROVIDER = 'groq';
    process.env.GROQ_API_KEY = 'server-only-test-key';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        if (scenario === 'timeout') throw new DOMException('Timed out', 'AbortError');
        if (scenario === 'rate-limit') return new Response('', { status: 429 });
        return new Response(JSON.stringify({ choices: [{ message: { content: 'not-json' } }] }), {
          status: 200,
        });
      }),
    );
    const response = await POST(
      new Request('http://localhost/api/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          assistant: 'business-name',
          input: {
            businessType: 'Snack delivery',
            location: 'Pune',
            language: 'english',
            tone: 'modern',
            keywords: 'fresh',
            avoid: '',
          },
          consent: true,
        }),
        headers: { 'content-type': 'application/json' },
      }),
    );
    const body = (await response.json()) as {
      providerAttempted: boolean;
      fallbackReason: string;
      result: { provider: string };
    };
    expect(response.status).toBe(200);
    expect(body.providerAttempted).toBe(true);
    expect(body.fallbackReason).toBe(expectedReason);
    expect(body.result.provider).toBe('deterministic-fallback');
  });

  it('rejects oversized streamed bodies before JSON parsing', async () => {
    const response = await POST(
      new Request('http://localhost/api/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          assistant: 'business-name',
          input: { businessType: 'x'.repeat(30_000) },
          consent: true,
        }),
        headers: { 'content-type': 'application/json' },
      }),
    );
    expect(response.status).toBe(413);
  });

  it('does not consume the request window for invalid consent or form data', async () => {
    process.env.AI_RATE_LIMIT_PER_WINDOW = '1';
    const invalidConsent = await POST(
      new Request('http://localhost/api/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          assistant: 'business-name',
          input: { businessType: 'Snack delivery' },
          consent: false,
        }),
        headers: { 'content-type': 'application/json' },
      }),
    );
    expect(invalidConsent.status).toBe(400);

    const valid = await POST(
      new Request('http://localhost/api/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          assistant: 'business-name',
          input: { businessType: 'Snack delivery' },
          consent: true,
        }),
        headers: { 'content-type': 'application/json' },
      }),
    );
    expect(valid.status).toBe(200);

    const exhausted = await POST(
      new Request('http://localhost/api/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          assistant: 'business-name',
          input: { businessType: 'Snack delivery' },
          consent: true,
        }),
        headers: { 'content-type': 'application/json' },
      }),
    );
    expect(exhausted.status).toBe(429);
  });
});
