import { describe, expect, it } from 'vitest';

import { getSitemapPaths } from '@/app/sitemap';
import { categoryNames, categoryRegistry, toolRegistry } from '@/domain/registry';
import { taskGroups } from '@/domain/registry/presentation';
import { getToolPageRouteContract } from '@/lib/route-contract';
import { pageMetadata } from '@/lib/seo';
import {
  breadcrumbStructuredData,
  faqStructuredData,
  serializeStructuredData,
  toolStructuredData,
} from '@/lib/structured-data';

describe('SEO discovery contracts', () => {
  it('creates complete canonical page metadata', () => {
    const metadata = pageMetadata({ title: 'Example', description: 'Useful description', path: '/example' });
    expect(metadata.title).toBe('Example');
    expect(metadata.description).toBe('Useful description');
    expect(metadata.alternates?.canonical).toMatch(/\/example$/);
    expect(metadata.openGraph).toMatchObject({ title: 'Example', description: 'Useful description' });
    expect(metadata.twitter).toMatchObject({ title: 'Example', description: 'Useful description' });
  });

  it('strips trailing KarobarKit brand suffix so the layout template never double-brands titles', () => {
    for (const tool of toolRegistry) {
      const contract = getToolPageRouteContract(tool);
      expect(contract.title).not.toMatch(/KarobarKit\s*$/i);
    }
  });

  it('includes every live tool and the 6 unified categories once, and excludes removed pages and search', () => {
    const paths = getSitemapPaths();
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).not.toContain('/search');
    expect(paths).not.toContain('/case-study');
    expect(paths).not.toContain('/product-studio');
    expect(paths).not.toContain('/research');
    expect(paths).not.toContain('/freelancers');
    for (const tool of toolRegistry) expect(paths).toContain(`/tools/${tool.slug}`);
    for (const group of taskGroups) expect(paths).toContain(`/categories/${group.id}`);
  });

  it('derives the category directory copy from the registry', () => {
    expect(categoryNames).toContain('Everyday Utilities');
    expect(categoryNames.split(', ')).toHaveLength(categoryRegistry.length);
    for (const category of categoryRegistry) expect(categoryNames).toContain(category.name);
  });

  it('generates accurate breadcrumb, application and visible FAQ data', () => {
    const crumbs = breadcrumbStructuredData([
      { label: 'Home', href: '/' },
      { label: 'Tools', href: '/tools' },
      { label: 'CAGR Calculator' },
    ]);
    expect(crumbs.itemListElement).toHaveLength(3);
    expect(crumbs.itemListElement[2]).toMatchObject({ position: 3, name: 'CAGR Calculator' });
    expect(toolStructuredData(toolRegistry[0])).toMatchObject({
      '@type': 'WebApplication',
      name: toolRegistry[0].name,
    });
    expect(faqStructuredData(toolRegistry[0].faqs).mainEntity).toHaveLength(toolRegistry[0].faqs.length);
    expect(serializeStructuredData({ value: '</script>' })).not.toContain('</script>');
  });

  it('keeps metadata and sources populated for every tool', () => {
    for (const tool of toolRegistry) {
      expect(tool.seo.title).toContain(tool.name);
      expect(tool.seo.description.length).toBeGreaterThan(40);
      expect(tool.sources.length).toBeGreaterThan(0);
      for (const source of tool.sources) expect(() => new URL(source.url)).not.toThrow();
    }
  });
});
