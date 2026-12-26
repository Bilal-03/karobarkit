import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AIAssistantForm } from '@/components/tooling/ai-assistant-form';
import { businessNameAssistantTool } from '@/domain/registry/tools/phase6';

describe('Business Name assistant form', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('starts blank, supports Fill example, requires consent and clears old ideas on input change', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        if (String(url).includes('/api/ai/status')) {
          return new Response(
            JSON.stringify({ enabled: false, mode: 'deterministic-fallback', providers: [] }),
            {
              status: 200,
              headers: { 'content-type': 'application/json' },
            },
          );
        }
        return new Response(
          JSON.stringify({
            ok: true,
            result: {
              kind: 'business-name',
              title: 'A first naming shortlist',
              summary: 'Reviewable wording.',
              suggestions: ['Fresh Works', 'Pune Kitchen', 'Snack Studio'],
              sections: [{ heading: 'Next check', body: 'Check official registries.' }],
              metrics: [],
              warnings: ['No availability claim.'],
              promptVersion: 'business-name-v1.0',
              provider: 'deterministic-fallback',
              reviewRequired: true,
              redactedFields: [],
              transmittedFields: ['businessType'],
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }),
    );

    render(
      <AIAssistantForm
        kind="business-name"
        tool={{
          id: businessNameAssistantTool.id,
          name: businessNameAssistantTool.name,
          category: businessNameAssistantTool.category,
          defaultValues: businessNameAssistantTool.defaultValues,
          privacyNote: businessNameAssistantTool.privacyNote,
        }}
      />,
    );

    expect(screen.getByRole('textbox', { name: /What will the business do/ })).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Fill example' }));
    expect(screen.getByRole('textbox', { name: /What will the business do/ })).toHaveValue(
      'Healthy snack delivery',
    );

    await user.click(screen.getByRole('button', { name: 'Generate names' }));
    expect(screen.getByText('Please confirm before sending your brief.')).toBeInTheDocument();

    await user.click(screen.getByLabelText(/I understand this brief is processed/));
    await user.click(screen.getByRole('button', { name: 'Generate names' }));
    await waitFor(() => expect(screen.getByText('Fresh Works')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Copy ideas' })).toBeEnabled();

    await user.clear(screen.getByRole('textbox', { name: /What will the business do/ }));
    await user.type(screen.getByRole('textbox', { name: /What will the business do/ }), 'Repair shop');
    expect(screen.queryByText('Fresh Works')).not.toBeInTheDocument();
  });
});
