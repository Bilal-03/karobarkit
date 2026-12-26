import Link from 'next/link';
import { ToolIcon } from './tool-icon';

import type { ToolExecutionMode, ToolKind, ToolLifecycle } from '@/domain/registry/types';

interface ToolCardProps {
  href: string;
  name: string;
  summary: string;
  categoryLabel: string;
  taskGroup?: string;
  kind?: ToolKind;
  presentation?: { description?: string; iconKey?: string };
  featured?: boolean;
  lifecycle?: ToolLifecycle;
  executionMode?: ToolExecutionMode;
}

export function ToolCard({
  href,
  name,
  summary,
  taskGroup,
  kind,
  presentation,
  featured = false,
  executionMode = 'local-only',
}: ToolCardProps) {
  const badge =
    kind === 'ai-assisted'
      ? 'AI'
      : executionMode === 'network-required' && kind !== 'data-backed'
        ? 'Online'
        : null;
  return (
    <article className={`tool-card${featured ? ' tool-card--featured' : ''}`}>
      <Link className="tool-card__link" href={href}>
        <div className="tool-card__topline">
          <ToolIcon category={presentation?.iconKey ?? taskGroup ?? 'pricing-business'} />
          {badge ? <span className="local-badge">{badge}</span> : null}
        </div>
        <h3>{name}</h3>
        <p>{presentation?.description ?? summary.split('. ')[0].replace(/\.$/, '')}.</p>
      </Link>
    </article>
  );
}
