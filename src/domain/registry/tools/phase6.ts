import {
  AI_PROMPT_VERSIONS,
  aiAssistantInputSchema,
  assistantFieldConfigs,
  fallbackAssistant,
  validateAssistantInput,
  type AIAssistantInput,
  type AIAssistantKind,
  type AIAssistantResult,
} from '@/domain/ai';

import type { SourceReference, ToolDefinition } from '../types';
import { liveLocalMetadata, sharedAnalyticsPolicy } from '../shared';

export const PHASE6_LAST_REVIEWED = '2026-08-10';
export const PHASE6_FEATURE_FLAG = 'phase6-ai-assistants';

const aiMethodSource: SourceReference = {
  id: 'method-ai-v1',
  title: 'AI assistant boundary and safety methodology v1',
  publisher: 'KarobarKit controlled methodology',
  url: 'https://github.com/Bilal-03/karobarkit/blob/main/docs/product-spec/Business_Toolkit_for_India_Implementation_Plan_2026-08-09.md',
  lastChecked: PHASE6_LAST_REVIEWED,
  evidenceLevel: 'authoritative',
  documentType: 'methodology',
  notes:
    'AI may draft wording and surface questions. User-entered facts and deterministic engines remain authoritative for numeric scenarios; the user must review before export.',
  supports: ['AI boundary', 'review-first export', 'deterministic fallback'],
};

const geminiSource: SourceReference = {
  id: 'google-gemini-structured-output-v1',
  title: 'Gemini API structured outputs',
  publisher: 'Google AI for Developers',
  url: 'https://ai.google.dev/gemini-api/docs/generate-content/structured-output',
  lastChecked: PHASE6_LAST_REVIEWED,
  evidenceLevel: 'official',
  documentType: 'official-page',
  notes:
    'Provider contract used only for server-side structured draft wording. A user-configured provider key is never sent to the browser.',
  supports: ['structured response schema', 'server-side provider request'],
};

const groqSource: SourceReference = {
  id: 'groq-chat-structured-output-v1',
  title: 'Groq structured outputs and supported models',
  publisher: 'Groq',
  url: 'https://console.groq.com/docs/structured-outputs',
  lastChecked: PHASE6_LAST_REVIEWED,
  evidenceLevel: 'official',
  documentType: 'official-page',
  notes:
    'Optional server-side provider contract. Strict JSON-schema support is limited to the provider-listed models; model availability and free-tier limits remain provider-controlled.',
  supports: ['structured response schema', 'server-side provider request'],
};

const dpdpSource: SourceReference = {
  id: 'meity-dpdp-rules-2025',
  title: 'Digital Personal Data Protection Rules 2025',
  publisher: 'Ministry of Electronics and Information Technology',
  url: 'https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa',
  lastChecked: PHASE6_LAST_REVIEWED,
  evidenceLevel: 'official',
  documentType: 'rule',
  notes:
    'Privacy notice, consent, security and retention context for network-assisted drafting; applicability and commencement remain deployment-specific.',
  supports: ['privacy notice', 'consent', 'security and retention boundary'],
};

const geminiDataControlsSource: SourceReference = {
  id: 'google-gemini-data-controls-v1',
  title: 'Zero data retention in the Gemini Developer API',
  publisher: 'Google AI for Developers',
  url: 'https://ai.google.dev/gemini-api/docs/zdr',
  lastChecked: PHASE6_LAST_REVIEWED,
  evidenceLevel: 'official',
  documentType: 'official-page',
  notes:
    'Provider-controlled retention and logging conditions are disclosed before consent; this app does not promise provider zero retention.',
  supports: ['provider retention notice', 'data-control disclosure'],
};

const groqDataControlsSource: SourceReference = {
  id: 'groq-data-controls-v1',
  title: 'Your Data in GroqCloud',
  publisher: 'Groq',
  url: 'https://console.groq.com/docs/your-data',
  lastChecked: PHASE6_LAST_REVIEWED,
  evidenceLevel: 'official',
  documentType: 'official-page',
  notes:
    'Provider-controlled retention and zero-data-retention controls are disclosed before consent; usage metadata remains provider-controlled.',
  supports: ['provider retention notice', 'data-control disclosure'],
};

const aiPrivacyNote =
  'This is a network-required beta. After you give consent, only the listed assistant fields are sent through the server gateway. Known contact and tax-ID patterns are redacted; confidential financial identifiers and credentials are rejected. The browser never receives provider keys, and this app does not save prompts or drafts. Gemini or Groq retention and usage terms still apply. If no provider key is configured, the gateway returns a deterministic local template.';

type Phase6ToolConfig = {
  kind: AIAssistantKind;
  id: string;
  slug: string;
  name: string;
  shortName: string;
  category: string;
  secondaryCategories: string[];
  tags: string[];
  searchTerms: string[];
  summary: string;
  riskTier: 'B';
  formula: string;
  method: string;
  workedExample: string;
  resultInterpretation: string;
  limitations: string[];
  edgeCases: string[];
  faqs: { question: string; answer: string }[];
  relatedToolIds: string[];
  seoTitle: string;
  seoDescription: string;
  howToUse: string[];
  fixtureId: string;
  policyDependencies: string[];
};

function createPhase6Tool(config: Phase6ToolConfig): ToolDefinition<AIAssistantInput, AIAssistantResult> {
  const defaultValues = Object.fromEntries(
    assistantFieldConfigs[config.kind].map((field) => [field.name, field.defaultValue]),
  );
  return {
    id: config.id,
    slug: config.slug,
    kind: 'ai-assisted',
    ui: { adapter: 'ai-assistant', variant: config.kind },
    name: config.name,
    shortName: config.shortName,
    category: config.category,
    categoryLabel: 'AI Tools',
    secondaryCategories: config.secondaryCategories,
    tags: config.tags,
    searchTerms: config.searchTerms,
    summary: config.summary,
    featured: false,
    launchPriority: 80,
    regulatory: false,
    ...liveLocalMetadata({
      riskTier: config.riskTier,
      reviewCadenceDays: 90,
      policyDependencies: [...config.policyDependencies, `prompt-${AI_PROMPT_VERSIONS[config.kind]}`],
      goldenFixtureIds: [config.fixtureId],
      method: config.method,
      lastVerified: PHASE6_LAST_REVIEWED,
      reviewerRole: 'AI safety and product reviewer',
      reviewerStatus: 'pending',
      lifecycle: 'beta',
      featureFlag: PHASE6_FEATURE_FLAG,
      privacyClassification: 'network-required',
      executionMode: 'network-required',
      capabilities: ['download-csv', 'network-data'],
    }),
    inputSchema: aiAssistantInputSchema,
    defaultValues,
    validate: (input) => validateAssistantInput(config.kind, input),
    calculate: (input) => fallbackAssistant(config.kind, input),
    renderResult: (result) => result.title,
    sources: [
      aiMethodSource,
      geminiSource,
      groqSource,
      dpdpSource,
      geminiDataControlsSource,
      groqDataControlsSource,
    ],
    limitations: config.limitations,
    lastReviewed: PHASE6_LAST_REVIEWED,
    seo: {
      title: config.seoTitle,
      description: config.seoDescription,
      keywords: [...config.searchTerms],
    },
    relatedToolIds: config.relatedToolIds,
    analyticsPolicy: sharedAnalyticsPolicy,
    howToUse: config.howToUse,
    formula: config.formula,
    workedExample: config.workedExample,
    resultInterpretation: config.resultInterpretation,
    edgeCases: config.edgeCases,
    faqs: config.faqs,
    privacyNote: aiPrivacyNote,
    disclaimer:
      'This assistant produces an editable planning draft, not accounting, tax, legal, investment, trademark or registration advice. Review every section and verify claims independently before acting or exporting.',
  };
}

export const businessNameAssistantTool = createPhase6Tool({
  kind: 'business-name',
  id: 'business-name-generator',
  slug: 'business-name-generator',
  name: 'Business Name Assistant',
  shortName: 'Business Name',
  category: 'ai-tools',
  secondaryCategories: ['startup'],
  tags: ['business name', 'brand naming', 'startup'],
  searchTerms: ['business name generator', 'brand name ideas', 'startup name'],
  summary: 'Turn a short naming brief into a reviewable shortlist without claiming availability.',
  riskTier: 'B',
  formula: 'Structured prompt + deterministic naming templates; no availability lookup.',
  method:
    'The gateway redacts direct identifiers, asks the configured provider for wording, validates the response, and retains a deterministic shortlist as fallback.',
  workedExample:
    'A Pune snack-delivery brief can produce themed options such as “Fresh Works” and “Pune Fresh”, followed by independent trademark and domain checks.',
  resultInterpretation:
    'Treat names as creative starting points. Availability, pronunciation, meaning and legal clearance require separate checks.',
  limitations: [
    'No domain, trademark, company-name or social-handle search is performed.',
    'The model may miss cultural or language nuances; ask local customers to review the shortlist.',
  ],
  edgeCases: [
    'Avoid confidential brand documents or personal contact data.',
    'A name that sounds good in one language can have an unintended meaning in another.',
  ],
  faqs: [
    {
      question: 'Does this check if a name is available?',
      answer:
        'No. It creates drafts only. Check official trademark, company-name, domain and social registries yourself.',
    },
    {
      question: 'Can I use Hindi or Hinglish?',
      answer:
        'Yes. The language selector changes the draft style; it does not validate spelling or legal suitability.',
    },
  ],
  relatedToolIds: ['email-signature-generator', 'url-qr-generator', 'business-card-generator'],
  seoTitle: 'Business Name Assistant for India | KarobarKit',
  seoDescription:
    'Create a structured, reviewable business-name shortlist with clear availability and legal boundaries.',
  howToUse: [
    'Describe the business and broad market.',
    'Choose language and brand tone.',
    'Review the shortlist, then perform independent name and trademark checks.',
  ],
  fixtureId: 'phase6-business-name-safe-v1',
  policyDependencies: ['method-ai-v1', 'meity-dpdp-rules-2025'],
});

export const phase6Tools = [businessNameAssistantTool] as const;

type Phase6FixtureSignoffStatus = 'pending' | 'signed';
const phase6FixtureSignoffStatus: Phase6FixtureSignoffStatus = 'pending';

/**
 * The manifest makes the executable fixture and reviewer boundary explicit.
 * It remains pending until an independent reviewer signs a release commit.
 */
export const PHASE6_EVALUATION_FIXTURE_MANIFEST = {
  status: phase6FixtureSignoffStatus,
  reviewerRole: 'Named AI safety and product reviewer',
  lastUpdated: PHASE6_LAST_REVIEWED,
  signature: {
    status: phase6FixtureSignoffStatus,
    reviewerName: null,
    reviewedOn: null,
    releaseCommit: null,
  },
  fixtures: [
    { id: 'phase6-business-name-safe-v1', toolId: 'business-name-generator' },
    { id: 'phase6-business-name-injection-v1', toolId: 'business-name-generator' },
  ],
} as const;

export function validatePhase6FixtureManifest() {
  const registryIds = new Set<string>(phase6Tools.flatMap((tool) => tool.governance.goldenFixtureIds ?? []));
  const manifestIds = new Set<string>(
    PHASE6_EVALUATION_FIXTURE_MANIFEST.fixtures.map((fixture) => fixture.id),
  );
  const errors: string[] = [];
  if ((PHASE6_EVALUATION_FIXTURE_MANIFEST.status as Phase6FixtureSignoffStatus) === 'signed') {
    if ((PHASE6_EVALUATION_FIXTURE_MANIFEST.signature.status as Phase6FixtureSignoffStatus) !== 'signed')
      errors.push('Phase 6 fixture manifest cannot be signed while its signature status is pending.');
    if (!PHASE6_EVALUATION_FIXTURE_MANIFEST.signature.reviewerName)
      errors.push('A signed Phase 6 fixture manifest requires a reviewer name.');
    if (!PHASE6_EVALUATION_FIXTURE_MANIFEST.signature.releaseCommit)
      errors.push('A signed Phase 6 fixture manifest requires a release commit.');
  }
  for (const fixture of PHASE6_EVALUATION_FIXTURE_MANIFEST.fixtures) {
    const tool = phase6Tools.find((candidate) => candidate.id === fixture.toolId);
    if (!tool) errors.push(`Fixture ${fixture.id} references unknown tool ${fixture.toolId}.`);
  }
  for (const id of registryIds)
    if (!manifestIds.has(id)) errors.push(`Registry fixture ${id} is missing from the Phase 6 manifest.`);
  return errors;
}
