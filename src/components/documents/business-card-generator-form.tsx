'use client';
import { PresentedControls } from '@/components/ui/field-groups';
import { GuidedDocumentForm, DocumentSection, documentFlows } from './guided-document-form';
import { SavedBusinessDetails } from '@/components/workspace/document-workspace-controls';

import { useEffect, useMemo, useRef, useState } from 'react';

import type { FieldError } from '@/domain/calculations/types';
import { DOCUMENT_ACCENTS } from '@/domain/documents/constants';
import {
  businessCardDefaultValues,
  calculateBusinessCard,
  type BusinessCardDocument,
  type BusinessCardInput,
  validateBusinessCardInput,
} from '@/domain/documents/business-card';
import { documentExportErrorMessage, downloadDocumentPdf, printDocument } from '@/lib/documents/export';
import { trackEvent } from '@/lib/analytics';

import { DocumentPreview } from './document-preview';
import { LogoUploader } from './logo-uploader';
import { Button } from '@/components/ui/button';
import { InputField, SelectField, TextareaField } from '@/components/ui/form-field';
import { ErrorSummary } from '@/components/ui/form-error';
import { StateBlock } from '@/components/ui/trust-blocks';
import { focusResult, useLiveCalculation } from '@/components/tooling/use-live-calculation';

interface BusinessCardToolProps {
  id: string;
  category: string;
  defaultValues: unknown;
}

function fieldError(errors: FieldError[], field: string) {
  return errors.find((error) => error.field === field)?.message;
}
function cloneInput(value: unknown): BusinessCardInput {
  return { ...((value as BusinessCardInput | undefined) ?? businessCardDefaultValues) };
}
export function BusinessCardGeneratorForm({ tool }: { tool: BusinessCardToolProps }) {
  const initialValues = useMemo(() => cloneInput(tool.defaultValues), [tool.defaultValues]);
  const [resetVersion, setResetVersion] = useState(0);
  const [values, setValues] = useState<BusinessCardInput>(initialValues);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isInteractive, setIsInteractive] = useState(false);
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const printTargetId = 'business-card-document-print-area';
  const { result, errors, calculationError, clearFieldError, clearErrors, submit, reportErrors } =
    useLiveCalculation<BusinessCardInput, BusinessCardDocument>({
      values,
      validate: (input) => {
        const validation = validateBusinessCardInput(input);
        return validation.success ? { success: true as const, data: input } : validation;
      },
      calculate: (input) => calculateBusinessCard(input),
      onResult: (_nextResult, source) => {
        if (source === 'submit') {
          trackEvent('tool_completed', { toolId: tool.id });
          trackEvent('result_generated', { toolId: tool.id });
          window.requestAnimationFrame(() => focusResult(resultRef.current));
        }
      },
      onValidationFailure: (validationErrors, source) => {
        if (source === 'submit') {
          trackEvent('tool_validation_failed', {
            toolId: tool.id,
            errorCodes: validationErrors.map((error) => error.code),
          });
        }
      },
    });

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setIsInteractive(true));
    trackEvent('tool_viewed', { toolId: tool.id, category: tool.category });
    return () => window.cancelAnimationFrame(frame);
  }, [tool.category, tool.id]);
  useEffect(() => {
    if (!errors.length) return;
    const frame = window.requestAnimationFrame(() => errorSummaryRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [errors]);

  function clearResult() {
    setExportError(null);
    setExportStatus(null);
  }
  function updateValue(field: keyof BusinessCardInput, value: unknown) {
    setValues((current) => ({ ...current, [field]: value }) as BusinessCardInput);
    clearFieldError(field);
    clearResult();
  }
  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearResult();
    trackEvent('tool_started', { toolId: tool.id });
    submit();
  }
  function resetForm() {
    const isDirty = JSON.stringify(values) !== JSON.stringify(initialValues);
    if (isDirty && !window.confirm('Clear the entered card details and preview?')) return;
    setResetVersion((value) => value + 1);
    setValues(cloneInput(initialValues));
    clearErrors();
    clearResult();
  }
  async function downloadPdf() {
    if (!result) return;
    setIsExporting(true);
    setExportError(null);
    setExportStatus('Preparing your business card PDF locally…');
    try {
      await downloadDocumentPdf(result);
      trackEvent('result_downloaded', { toolId: tool.id, format: 'pdf' });
      setExportStatus('PDF download started.');
    } catch (error) {
      setExportError(documentExportErrorMessage(error));
      setExportStatus(null);
    } finally {
      setIsExporting(false);
    }
  }
  function printPreview() {
    try {
      printDocument(printTargetId);
      trackEvent('result_printed', { toolId: tool.id, pageSize: 'a4' });
      setExportError(null);
      setExportStatus('Print dialog opened. Check paper size and trimming.');
    } catch (error) {
      setExportError(documentExportErrorMessage(error));
      setExportStatus(null);
    }
  }

  return (
    <div className="calculator-layout document-generator-layout business-card-generator-layout">
      <section className="calculator-card document-form-card" aria-labelledby="business-card-form-title">
        <div className="calculator-card__heading">
          <div>
            <p className="eyebrow">Asset generator</p>
            <h2 id="business-card-form-title">Create a business card</h2>
          </div>
          <span className="local-badge">Runs locally</span>
        </div>
        <SavedBusinessDetails
          values={values}
          onLoad={(next) => {
            setValues(next);
            clearErrors();
            setExportError(null);
          }}
        />
        <GuidedDocumentForm
          key={resetVersion}
          definition={documentFlows.businessCard}
          validate={() => {
            const checked = validateBusinessCardInput(values);
            return checked.success ? [] : checked.errors;
          }}
          errors={errors}
          onPreview={submit}
          onStepErrors={reportErrors}
          onSubmit={onSubmit}
          noValidate
          data-interactive={isInteractive ? 'true' : 'false'}
        >
          <ErrorSummary ref={errorSummaryRef} errors={errors} />
          <DocumentSection stepId="parties" className="document-form-section">
            <legend>Business identity</legend>
            <PresentedControls toolId={tool.id}>
              <InputField
                id="businessName"
                label="Business name"
                value={values.businessName}
                onChange={(event) => updateValue('businessName', event.target.value)}
                error={fieldError(errors, 'businessName')}
                autoComplete="organization"
                required
              />
              <TextareaField
                id="businessAddress"
                label="Business address"
                value={values.businessAddress}
                onChange={(event) => updateValue('businessAddress', event.target.value)}
                error={fieldError(errors, 'businessAddress')}
                rows={3}
                required
              />
              <details className="optional-fields">
                <summary>More options</summary>
                <div className="form-grid form-grid--two">
                  <InputField
                    id="phone"
                    label="Business phone (optional)"
                    value={values.phone}
                    onChange={(event) => updateValue('phone', event.target.value)}
                    error={fieldError(errors, 'phone')}
                    inputMode="tel"
                  />
                  <InputField
                    id="email"
                    label="Business email (optional)"
                    value={values.email}
                    onChange={(event) => updateValue('email', event.target.value)}
                    error={fieldError(errors, 'email')}
                    type="email"
                  />
                </div>
                <InputField
                  id="website"
                  label="Business website (optional)"
                  value={values.website}
                  onChange={(event) => updateValue('website', event.target.value)}
                  error={fieldError(errors, 'website')}
                  inputMode="url"
                />
                <div className="form-grid form-grid--two">
                  <InputField
                    id="gstin"
                    label="GSTIN (optional)"
                    value={values.gstin}
                    onChange={(event) => updateValue('gstin', event.target.value)}
                    error={fieldError(errors, 'gstin')}
                    help="Displayed as entered; not verified."
                  />
                  <InputField
                    id="tagline"
                    label="Business tagline (optional)"
                    value={values.tagline}
                    onChange={(event) => updateValue('tagline', event.target.value)}
                    error={fieldError(errors, 'tagline')}
                  />
                </div>
                <LogoUploader logo={values.logo} onChange={(logo) => updateValue('logo', logo)} />
              </details>
            </PresentedControls>
          </DocumentSection>
          <DocumentSection stepId="parties" className="document-form-section">
            <legend>Card details</legend>
            <PresentedControls toolId={tool.id}>
              <InputField
                id="personName"
                label="Person name"
                value={values.personName}
                onChange={(event) => updateValue('personName', event.target.value)}
                error={fieldError(errors, 'personName')}
                autoComplete="name"
                required
              />
              <InputField
                id="designation"
                label="Designation (optional)"
                value={values.designation}
                onChange={(event) => updateValue('designation', event.target.value)}
                error={fieldError(errors, 'designation')}
              />
              <div className="form-grid form-grid--two">
                <InputField
                  id="cardPhone"
                  label="Card phone (optional)"
                  value={values.cardPhone}
                  onChange={(event) => updateValue('cardPhone', event.target.value)}
                  error={fieldError(errors, 'cardPhone')}
                  inputMode="tel"
                />
                <InputField
                  id="cardEmail"
                  label="Card email (optional)"
                  value={values.cardEmail}
                  onChange={(event) => updateValue('cardEmail', event.target.value)}
                  error={fieldError(errors, 'cardEmail')}
                  type="email"
                />
              </div>
              <InputField
                id="cardWebsite"
                label="Card website (optional)"
                value={values.cardWebsite}
                onChange={(event) => updateValue('cardWebsite', event.target.value)}
                error={fieldError(errors, 'cardWebsite')}
                inputMode="url"
              />
              <TextareaField
                id="cardAddress"
                label="Card address (optional)"
                value={values.cardAddress}
                onChange={(event) => updateValue('cardAddress', event.target.value)}
                error={fieldError(errors, 'cardAddress')}
                rows={2}
              />
              <InputField
                id="cardTagline"
                label="Personal tagline (optional)"
                value={values.cardTagline}
                onChange={(event) => updateValue('cardTagline', event.target.value)}
                error={fieldError(errors, 'cardTagline')}
              />
              <TextareaField
                id="cardNote"
                label="Back-of-card note (optional)"
                value={values.cardNote}
                onChange={(event) => updateValue('cardNote', event.target.value)}
                error={fieldError(errors, 'cardNote')}
                rows={3}
              />
            </PresentedControls>
          </DocumentSection>
          <DocumentSection stepId="details" className="document-form-section">
            <legend>Style</legend>
            <PresentedControls toolId={tool.id}>
              <div className="form-grid form-grid--two">
                <SelectField
                  id="template"
                  label="Layout"
                  value={values.template}
                  onChange={(event) =>
                    updateValue('template', event.target.value as BusinessCardInput['template'])
                  }
                  error={fieldError(errors, 'template')}
                >
                  <option value="editorial">Editorial edge</option>
                  <option value="formal">Formal frame</option>
                </SelectField>
                <SelectField
                  id="accent"
                  label="Accent"
                  value={values.accent}
                  onChange={(event) =>
                    updateValue('accent', event.target.value as BusinessCardInput['accent'])
                  }
                  error={fieldError(errors, 'accent')}
                >
                  {DOCUMENT_ACCENTS.map((accent) => (
                    <option value={accent.value} key={accent.value}>
                      {accent.label}
                    </option>
                  ))}
                </SelectField>
              </div>
            </PresentedControls>
          </DocumentSection>
          <DocumentSection stepId="review">
            <div className="document-form__actions">
              <Button type="submit" fullWidth>
                Create business card
              </Button>
              <Button type="button" variant="secondary" fullWidth onClick={resetForm}>
                Reset
              </Button>
            </div>
          </DocumentSection>
        </GuidedDocumentForm>
      </section>
      <section
        className="calculator-result document-result"
        ref={resultRef}
        tabIndex={-1}
        aria-labelledby="business-card-result-title"
      >
        {calculationError ? (
          <StateBlock titleId="business-card-result-title" title="We could not create that card" tone="error">
            {calculationError}
          </StateBlock>
        ) : result ? (
          <>
            <div className="calculator-result__heading">
              <div>
                <p className="eyebrow">Preview and export</p>
                <h2 id="business-card-result-title">Your business card is ready</h2>
              </div>
              <span className="result-status">Live · proof</span>
            </div>
            <DocumentPreview document={result} targetId={printTargetId} />
            {exportStatus ? (
              <p className="export-status" role="status">
                {exportStatus}
              </p>
            ) : null}
            {exportError ? (
              <p className="export-error" role="alert">
                {exportError}
              </p>
            ) : null}
            <div className="inline-actions generator-actions">
              <Button type="button" onClick={downloadPdf} disabled={isExporting}>
                {isExporting ? 'Preparing PDF…' : 'Download PDF'}
              </Button>
              <Button type="button" variant="secondary" onClick={printPreview}>
                Print proof
              </Button>
            </div>
            <p className="document-export-help">
              The output is an A4 proof sheet. Check printer alignment, stock and trimming before production.
            </p>
          </>
        ) : (
          <StateBlock
            titleId="business-card-result-title"
            title="Your A4 card proof will appear here"
            tone="empty"
          >
            Complete the business and person fields to create a local proof sheet.
          </StateBlock>
        )}
      </section>
    </div>
  );
}
