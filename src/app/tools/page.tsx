import { Suspense } from 'react';

import { DirectoryToolSearch } from '@/components/search/live-tool-search';
import { Container } from '@/components/ui/container';
import { toolDiscoveryIndex, toolRegistry } from '@/domain/registry';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'All business tools',
  description:
    'Browse every KarobarKit calculator, document generator, QR tool and utility in one simple list.',
  path: '/tools',
});

export default function ToolsPage() {
  const totalBrowsable = toolRegistry.length + 1; // + Decision Workbench
  return (
    <>
      <section className="info-hero">
        <Container>
          <p className="eyebrow">Tool directory</p>
          <div className="directory-heading">
            <div>
              <h1>All tools</h1>
              <p className="lede">Search by task or pick a category — everything is on one page.</p>
            </div>
            <span className="result-count">{totalBrowsable} tools</span>
          </div>
        </Container>
      </section>
      <Container>
        <div className="search-section">
          <Suspense
            fallback={
              <div className="state-block state-block--loading" aria-live="polite">
                <strong>Loading directory controls</strong>
                <p>The tool list is ready; filters are reading this URL.</p>
              </div>
            }
          >
            <DirectoryToolSearch id="directory-search" tools={toolDiscoveryIndex} />
          </Suspense>
        </div>
      </Container>
    </>
  );
}
