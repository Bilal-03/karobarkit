import Link from 'next/link';
import { Container, Section } from '@/components/ui/container';
import { ToolIcon } from '@/components/ui/tool-icon';
import { JsonLd } from '@/components/seo/json-ld';
import { LiveToolSearch } from '@/components/search/live-tool-search';
import { SavedDrafts } from '@/components/workspace/saved-drafts';
import { toolDiscoveryIndex } from '@/domain/registry';
import { taskGroups } from '@/domain/registry/presentation';
import { pageMetadata } from '@/lib/seo';
import { websiteStructuredData } from '@/lib/structured-data';

export const metadata = pageMetadata({
  title: 'Simple business paperwork, pricing and payments',
  description: 'Simple tools for your everyday business paperwork, pricing, and payments. No account needed.',
  path: '/',
});

const tasks = [
  ['Create an invoice', 'Prepare a clear invoice for your customer.', 'invoice-generator'],
  ['Prepare a quotation', 'Send an itemised offer before work begins.', 'quotation-generator'],
  ['Make a payment receipt', 'Acknowledge a payment you have received.', 'payment-receipt-generator'],
  ['Create a UPI payment QR', 'Make a payment QR to share or print.', 'upi-standee'],
  ['Calculate selling price', 'Work out a price from your costs and margin.', 'pricing-calculator'],
  ['Add or remove GST', 'See the tax amount and total clearly.', 'gst-calculator'],
] as const;

export default function HomePage() {
  return (
    <>
      <JsonLd data={websiteStructuredData()} />
      <Container>
        <section className="business-home-intro">
          <p className="eyebrow">For small businesses and freelancers in India</p>
          <h1>Everyday business, made simpler.</h1>
          <p>Simple tools for your everyday business paperwork, pricing, and payments. No account needed.</p>
          <div className="home-search-wrap">
            <LiveToolSearch id="home-search" tools={toolDiscoveryIndex} variant="home" />
          </div>
        </section>

        <section aria-label="Everyday business tasks" className="business-task-grid">
          {tasks.map(([title, text, slug]) => (
            <Link className="business-task-card" href={`/tools/${slug}`} key={slug}>
              <h2>
                {title}
                <span aria-hidden="true"> ↗</span>
              </h2>
              <p>{text}</p>
            </Link>
          ))}
        </section>

        <p className="home-workflow-link">
          New to invoicing?{' '}
          <Link className="text-link" href="/tools?group=billing-documents#workflow">
            See the 3-step Quote → Invoice → Receipt workflow →
          </Link>
        </p>

        <Section title="Browse by category">
          <div className="compact-categories">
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
        </Section>

        <section className="home-drafts-row" aria-label="Saved drafts on this device">
          <SavedDrafts compact />
        </section>
      </Container>
    </>
  );
}
