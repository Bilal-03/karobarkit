import Link from 'next/link';
import { Container } from '@/components/ui/container';
import { JsonLd } from '@/components/seo/json-ld';
import { toolStructuredData } from '@/lib/structured-data';
import { ToolInteraction } from './tool-renderers';
import { StudioReveal } from '@/components/ui/studio-motion';
import { LegacyHelpLink } from './legacy-help-link';
import { getTaskGroupById, toolPresentations } from '@/domain/registry/presentation';
import { PolicyReviewNotice } from './policy-review-notice';
import type { SupportedTool } from './tool-types';
export function ToolPage({ tool }: { tool: SupportedTool }) {
  const presentation = toolPresentations[tool.id];
  if (!presentation) throw new Error(`Missing presentation for ${tool.id}`);
  const group = getTaskGroupById(presentation.group);
  return (
    <Container>
      <JsonLd data={toolStructuredData(tool)} />
      <LegacyHelpLink slug={tool.slug} />
      <div className="workspace-heading">
        <div>
          <nav className="workspace-back" aria-label="Breadcrumb">
            <Link href="/tools">All tools</Link>
            {group ? (
              <>
                <span aria-hidden="true"> / </span>
                <Link href={`/tools?group=${group.id}`}>{group.name}</Link>
              </>
            ) : null}
          </nav>
          <h1>{tool.name}</h1>
        </div>
        <Link href={`/tools/${tool.slug}/help`} className="workspace-help-link">
          Guide &amp; sources
        </Link>
      </div>
      <PolicyReviewNotice
        toolId={tool.id}
        slug={tool.slug}
        lastVerified={tool.trust.lastVerified}
        cadenceDays={tool.governance.reviewCadenceDays}
      >
        <StudioReveal>
          <ToolInteraction
            tool={{
              id: tool.id,
              name: tool.name,
              category: tool.category,
              defaultValues: tool.defaultValues,
              privacyNote: tool.privacyNote,
              sources: tool.sources,
              ui: tool.ui,
            }}
          />
        </StudioReveal>
      </PolicyReviewNotice>
    </Container>
  );
}
