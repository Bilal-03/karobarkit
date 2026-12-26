import { InfoPage } from '@/components/layout/info-page';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Privacy',
  description: 'See how KarobarKit handles inputs, saved drafts, network tools and analytics.',
  path: '/privacy',
});

export default function PrivacyPage() {
  return (
    <InfoPage
      eyebrow="Your data"
      title="Private by default, clear by design"
      intro="Most KarobarKit tools run completely in your browser. This page explains the exact data boundary for every tool type."
    >
      <div className="prose">
        <section>
          <h2>Local browser tools</h2>
          <p>
            Calculators, document generators, QR/barcode tools, image resizers and PDF merge/split run
            directly in your browser. Values you type, selected images, logos, PDFs and generated files are
            not uploaded to a server or included in analytics. Document-to-document handoffs (for example,
            Quotation → Invoice) use temporary tab-only session storage and clear when consumed or when the
            tab closes.
          </p>
        </section>
        <section>
          <h2>Saved drafts, business details &amp; checklist</h2>
          <p>
            If you save document drafts, reusable business details or price comparisons at /workspace, or add
            tasks in the To-do Checklist, they stay in your browser’s local storage on this device only. Logos
            are excluded from saved drafts. Anyone using this browser profile can read saved records. You can
            export a private JSON backup, restore a backup or delete all saved workspace data anytime from
            /workspace.
          </p>
        </section>
        <section>
          <h2>Two tools that use our server</h2>
          <ul>
            <li>
              <strong>Currency Converter (/api/fx-rate):</strong> when you fetch a live rate, our server
              requests a free public daily reference rate from Frankfurter (with ExchangeRate-API fallback)
              for the selected currency pair only. Your entered amount is never sent.
            </li>
            <li>
              <strong>Business Name Assistant (/api/ai/assist):</strong> only after you tick the consent
              checkbox, the brief fields are sent through our server gateway to the configured AI provider.
              Common contact/tax IDs are redacted, confidential identifiers are rejected, and prompts are not
              saved by KarobarKit. Provider retention terms apply.
            </li>
          </ul>
        </section>
        <section>
          <h2>Analytics &amp; error reporting</h2>
          <p>
            Production traffic uses Vercel Web Analytics for aggregate page views, with query strings and URL
            fragments stripped so search queries and parameters are excluded. Analytics is disabled in local
            development, and Do Not Track / Global Privacy Control disable custom product events. Do not
            include private amounts or personal records in contact or error-report messages.
          </p>
        </section>
      </div>
    </InfoPage>
  );
}
