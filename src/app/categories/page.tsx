import Link from 'next/link';

import { Container } from '@/components/ui/container';
import { ToolIcon } from '@/components/ui/tool-icon';
import { toolDiscoveryIndex } from '@/domain/registry';
import { taskGroups } from '@/domain/registry/presentation';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Tool categories',
  description: 'Browse KarobarKit tools grouped by everyday business task.',
  path: '/categories',
});

export default function CategoriesPage() {
  return (
    <>
      <section className="info-hero">
        <Container narrow>
          <p className="eyebrow">Categories</p>
          <h1>Browse tools by business task</h1>
          <p className="lede">Pick a category to see every tool inside it — no hunting required.</p>
        </Container>
      </section>
      <Container>
        <div className="section category-grid">
          {taskGroups.map((group) => {
            const extra = group.id === 'pricing-business' ? 1 : 0; // Decision Workbench
            const count = toolDiscoveryIndex.filter((t) => t.taskGroup === group.id).length + extra;
            return (
              <Link className="category-tile" key={group.id} href={`/tools?group=${group.id}`}>
                <ToolIcon category={group.id} />
                <span>
                  <strong>{group.name}</strong>
                  <small>
                    {group.description} · {count} tools
                  </small>
                </span>
                <span aria-hidden="true">→</span>
              </Link>
            );
          })}
        </div>
      </Container>
    </>
  );
}
