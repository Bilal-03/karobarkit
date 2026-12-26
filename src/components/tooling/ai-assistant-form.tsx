'use client';
import { ExampleButton, FieldGroups } from '@/components/ui/field-groups';

import { useEffect, useMemo, useRef, useState } from 'react';

import {
  assistantExampleValues,
  assistantFieldConfigs,
  validateAssistantInput,
  type AIAssistantInput,
  type AIAssistantKind,
  type AIAssistantResult,
  type AssistantFieldConfig,
} from '@/domain/ai';
import type { FieldError } from '@/domain/calculations/types';
import { trackEvent } from '@/lib/analytics';

import { Button } from '@/components/ui/button';
import { CheckboxField, InputField, SelectField, TextareaField } from '@/components/ui/form-field';
import { ErrorSummary } from '@/components/ui/form-error';
import { StateBlock } from '@/components/ui/trust-blocks';
import { focusResult } from './use-live-calculation';

interface AIAssistantFormProps {
  kind: AIAssistantKind;
  tool: {
    id: string;
    name: string;
    category: string;
    defaultValues: unknown;
    privacyNote: string;
  };
}

function getFieldError(errors: FieldError[], field: string) {
  return errors.find((error) => error.field === field)?.message;
}

function draftText(result: AIAssistantResult) {
  const suggestions =
    result.suggestions.length > 0 ? ['Name ideas:', ...result.suggestions.map((item) => `- ${item}`)] : [];
  const sections = result.sections.flatMap((section) => [`${section.heading}:`, section.body]);
  return [result.title, result.summary, ...suggestions, ...sections].join('\n\n');
}

function escapeCsv(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

function renderField(
  field: AssistantFieldConfig,
  values: AIAssistantInput,
  errors: FieldError[],
  updateValue: (field: string, value: string) => void,
) {
  const common = {
    id: field.name,
    name: field.name,
    label: field.label,
    help: field.help,
    value: values[field.name] ?? '',
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      updateValue(field.name, event.target.value),
    error: getFieldError(errors, field.name),
    required: field.required !== false,
  };

  if (field.type === 'select') {
    return (
      <SelectField key={field.name} {...common}>
        {field.options?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </SelectField>
    );
  }

  if (field.type === 'textarea') {
    return <TextareaField key={field.name} {...common} rows={3} />;
  }

  return <InputField key={field.name} {...common} type="text" autoComplete="off" />;
}

function downloadDraft(kind: AIAssistantKind, result: AIAssistantResult, text: string) {
  const rows = [
    ['KarobarKit name ideas', kind],
    ['Provider mode', result.provider],
    ['Note', 'Creative suggestions only; check trademark and domain availability independently.'],
    [],
    ...text.split('\n').map((line) => [line]),
  ];
  const csv = rows.map((row) => row.map((cell) => escapeCsv(String(cell))).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'business-name-ideas.csv';
  anchor.click();
  URL.revokeObjectURL(url);
}

export function AIAssistantForm({ kind, tool }: AIAssistantFormProps) {
  const fields = assistantFieldConfigs[kind];
  const blankValues = useMemo(
    () => Object.fromEntries(fields.map((field) => [field.name, field.defaultValue])),
    [fields],
  );
  const [values, setValues] = useState<AIAssistantInput>(blankValues);
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [result, setResult] = useState<AIAssistantResult | null>(null);
  const [editableDraft, setEditableDraft] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const [providerDetail, setProviderDetail] = useState('Checking provider status…');
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const inputRevision = useRef(0);

  useEffect(() => {
    trackEvent('tool_viewed', { toolId: tool.id, category: tool.category });
  }, [tool.category, tool.id]);

  useEffect(() => {
    let active = true;
    void fetch('/api/ai/status', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('status unavailable');
        return (await response.json()) as {
          mode?: string;
          providers?: Array<{ provider: string; model: string }>;
        };
      })
      .then((status) => {
        if (!active) return;
        if (status.mode === 'deterministic-fallback') {
          setProviderDetail('No external AI key is configured; local template ideas are used instead.');
          return;
        }
        const names = (status.providers ?? []).map((provider) => provider.provider).join(' or ');
        setProviderDetail(`Your brief is sent through our server to ${names}. Do not include private data.`);
      })
      .catch(() => {
        if (active) setProviderDetail('Do not enter private, identity, payment or client details.');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (errors.length === 0) return;
    const frame = window.requestAnimationFrame(() => errorSummaryRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [errors]);

  function updateValue(field: string, value: string) {
    inputRevision.current += 1;
    setValues((current) => ({ ...current, [field]: value }));
    setResult(null);
    setEditableDraft('');
    setErrors((current) => current.filter((error) => error.field !== field));
    setRequestError(null);
    setActionStatus(null);
  }

  function fillExample() {
    inputRevision.current += 1;
    setValues({ ...assistantExampleValues[kind] });
    setErrors([]);
    setRequestError(null);
  }

  async function generateDraft() {
    const submittedRevision = inputRevision.current;
    setIsGenerating(true);
    setRequestError(null);
    setActionStatus(null);
    trackEvent('tool_started', { toolId: tool.id });
    try {
      const response = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assistant: kind, input: values, consent: true }),
      });
      const body = (await response.json()) as {
        ok?: boolean;
        result?: AIAssistantResult;
        error?: string;
        fieldErrors?: FieldError[];
      };
      if (!response.ok || !body.ok || !body.result) {
        if (body.fieldErrors && submittedRevision === inputRevision.current) setErrors(body.fieldErrors);
        throw new Error(body.error || 'Could not generate name ideas.');
      }
      if (submittedRevision !== inputRevision.current) return;
      setResult(body.result);
      setEditableDraft(draftText(body.result));
      setIsEditing(false);
      window.requestAnimationFrame(() => focusResult(resultRef.current));
      trackEvent('tool_completed', { toolId: tool.id });
      trackEvent('result_generated', { toolId: tool.id });
    } catch (error) {
      if (submittedRevision === inputRevision.current)
        setRequestError(error instanceof Error ? error.message : 'Could not generate name ideas.');
    } finally {
      setIsGenerating(false);
    }
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors([]);
    setRequestError(null);
    if (!consent) {
      setConsentError('Please confirm before sending your brief.');
      return;
    }
    setConsentError(null);
    const validation = validateAssistantInput(kind, values);
    if (!validation.success) {
      setErrors(validation.errors);
      trackEvent('tool_validation_failed', {
        toolId: tool.id,
        errorCodes: validation.errors.map((error) => error.code),
      });
      return;
    }
    void generateDraft();
  }

  async function copyDraft() {
    if (!result) return;
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(editableDraft);
    } else {
      const helper = document.createElement('textarea');
      helper.value = editableDraft;
      helper.setAttribute('readonly', 'true');
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      document.execCommand('copy');
      helper.remove();
    }
    setActionStatus('Copied to clipboard.');
    trackEvent('result_copied', { toolId: tool.id });
  }

  return (
    <div className="calculator-layout ai-assistant-layout">
      <section className="calculator-card" aria-labelledby="ai-assistant-form-title">
        <div className="studio-card-heading">
          <h2 id="ai-assistant-form-title">Describe your business</h2>
          <ExampleButton onClick={fillExample} />
        </div>
        <p className="reference-note">
          Uses AI on our server — avoid private or client details.{' '}
          <a href={`/tools/${tool.id}/help#source-register`}>Details</a>
        </p>
        <form onSubmit={onSubmit} noValidate>
          <ErrorSummary ref={errorSummaryRef} errors={errors} />
          <FieldGroups
            toolId={tool.id}
            fields={fields}
            values={values}
            render={(field) => renderField(field, values, errors, updateValue)}
          />
          <CheckboxField
            id="ai-consent"
            label="I understand this brief is processed on the server to generate name ideas."
            checked={consent}
            onChange={(event) => {
              setConsent(event.target.checked);
              setConsentError(null);
            }}
            error={consentError ?? undefined}
          />
          <div className="studio-form-actions">
            <Button type="submit" fullWidth disabled={isGenerating}>
              {isGenerating ? 'Generating names…' : result ? 'Generate more names' : 'Generate names'}
            </Button>
          </div>
          <p className="context-note">{providerDetail}</p>
        </form>
      </section>

      <section
        className="calculator-result"
        ref={resultRef}
        tabIndex={-1}
        aria-labelledby="ai-assistant-result-title"
      >
        {requestError ? (
          <StateBlock titleId="ai-assistant-result-title" title="Could not generate names" tone="error">
            {requestError}
          </StateBlock>
        ) : result ? (
          <>
            <div className="studio-card-heading">
              <h2 id="ai-assistant-result-title">{result.title}</h2>
              <span className="local-badge">
                {result.provider === 'deterministic-fallback' ? 'Local template' : 'AI ideas'}
              </span>
            </div>
            <p className="ai-assistant-summary">
              {result.suggestions.length > 0
                ? result.summary.replace(/^\d+\s+options/iu, `${result.suggestions.length} options`)
                : result.summary}
            </p>
            {result.suggestions.length > 0 ? (
              <ul className="plain-list name-suggestions">
                {result.suggestions.map((suggestion) => (
                  <li key={suggestion}>{suggestion}</li>
                ))}
              </ul>
            ) : null}
            <details className="field-group">
              <summary>{isEditing ? 'Hide editable text' : 'Edit or copy full list'}</summary>
              <TextareaField
                id="editable-draft"
                label="Editable list"
                value={editableDraft}
                onChange={(event) => setEditableDraft(event.target.value)}
                rows={8}
              />
            </details>
            <div className="inline-actions">
              <Button type="button" variant="secondary" onClick={() => void copyDraft()}>
                Copy ideas
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => downloadDraft(kind, result, editableDraft)}
              >
                Download CSV
              </Button>
            </div>
            {actionStatus ? (
              <p className="field__help" role="status">
                {actionStatus}
              </p>
            ) : null}
            <p className="context-note">
              Creative suggestions only — check trademark, company-name and domain availability independently.
            </p>
          </>
        ) : (
          <StateBlock titleId="ai-assistant-result-title" title="Your name ideas will appear here">
            Enter what your business does (or try Fill example) to get a fresh shortlist.
          </StateBlock>
        )}
      </section>
    </div>
  );
}
