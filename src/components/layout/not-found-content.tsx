import Link from 'next/link';

import { LiveToolSearch } from '@/components/search/live-tool-search';
import { Container } from '@/components/ui/container';
import { toolDiscoveryIndex } from '@/domain/registry';
import { taskGroups } from '@/domain/registry/presentation';

export function NotFoundContent() {
  return (
    <section className="not-found-page">
      <Container narrow>
        <p className="eyebrow">404 · Page not found</p>
        <h1>That page took a wrong turn.</h1>
        <p className="lede">
          The link may be old, or the tool may have moved to the main tools directory.
        </p>
        <LiveToolSearch id="not-found-search" tools={toolDiscoveryIndex} variant="not-found" />
        <div className="inline-actions">
          <Link className="button button--primary" href="/tools">
            Browse all tools
          </Link>
          <Link className="button button--ghost" href="/">
            Home
          </Link>
        </div>
        <ul className="category-link-list" aria-label="Tool categories">
          {taskGroups.map((group) => (
            <li key={group.id}>
              <Link href={`/tools?group=${group.id}`}>{group.name}</Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
