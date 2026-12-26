import { InfoPage } from '@/components/layout/info-page';
import { pageMetadata } from '@/lib/seo';
import { JsonLd } from '@/components/seo/json-ld';
import { faqStructuredData } from '@/lib/structured-data';
import { toolRegistry } from '@/domain/registry';
import type { FaqItem } from '@/domain/registry/types';

export const metadata = pageMetadata({
  title: 'Frequently asked questions',
  description: 'Plain answers about how KarobarKit works, your privacy, saved drafts and calculations.',
  path: '/faq',
});

const faqs: FaqItem[] = [
  {
    question: 'Do I need an account?',
    answer:
      'No. Every tool works immediately without signing up. You can optionally save document drafts and business details right inside your own browser.',
  },
  {
    question: 'Are my numbers and documents uploaded?',
    answer:
      'No. Calculators, QR generators, image/PDF utilities and document generators run directly in your browser. Only the Business Name Assistant sends your brief to an AI provider after you tick the consent checkbox, and the Currency Converter asks our server for a free public exchange rate when you click Fetch live rate.',
  },
  {
    question: 'How many tools are included?',
    answer: `KarobarKit currently includes ${toolRegistry.length + 1} tools organized across six task categories: Billing & Documents, GST, Tax & Salary, Pricing & Business, Loans & Finance, QR & Marketing, and Files & Utilities.`,
  },
  {
    question: 'Where are my saved drafts and checklist stored?',
    answer:
      'In your browser’s local storage on this device only. Clearing browser data deletes them, and there is no cloud sync. You can download or restore a private JSON backup anytime from Saved drafts.',
  },
  {
    question: 'Does the GST Calculator tell me the correct rate for my item?',
    answer:
      'No. It provides the headline 5% and 18% presets plus a Custom option for any other rate (0%, 3%, 12%, 28%, 40%, etc.). It does not classify goods or services or replace professional tax advice.',
  },
  {
    question: 'Are the results financial, tax or legal advice?',
    answer:
      'No. All calculators and document drafts are self-service aids using transparent formulas and dated reference rules. Check statutory rules, rates and official notices before filing or relying on a result.',
  },
  {
    question: 'How do I report a wrong result?',
    answer:
      'Use the Report an error page and describe the tool and issue. Please do not include private amounts, GSTINs or customer details.',
  },
];

export default function FaqPage() {
  return (
    <>
      <JsonLd data={faqStructuredData(faqs)} />
      <InfoPage
        eyebrow="Help"
        title="Questions, answered plainly"
        intro="A useful business toolkit should be clear about what it does and where your data stays."
      >
        <div className="faq-list">
          {faqs.map((faq) => (
            <details key={faq.question}>
              <summary>{faq.question}</summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </InfoPage>
    </>
  );
}
