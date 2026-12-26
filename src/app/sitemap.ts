import type { MetadataRoute } from 'next';

import { toolRegistry } from '@/domain/registry';
import { taskGroups } from '@/domain/registry/presentation';
import { absoluteUrl } from '@/lib/site';

const staticPaths = [
  '/',
  '/tools',
  '/categories',
  '/workspace',
  '/decision-workbench',
  '/methodology',
  '/gst-methodology',
  '/gst-policy-version',
  '/gst-source-verification',
  '/sources',
  '/about',
  '/contact',
  '/faq',
  '/privacy',
  '/terms',
  '/disclaimer',
  '/report-an-error',
];

export function getSitemapPaths() {
  return [
    ...staticPaths,
    ...taskGroups.map((group) => `/categories/${group.id}`),
    ...toolRegistry.map((tool) => `/tools/${tool.slug}`),
  ];
}

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...staticPaths.map((path) => ({
      url: absoluteUrl(path),
      lastModified: new Date('2026-12-26T00:00:00Z'),
    })),
    ...taskGroups.map((group) => ({
      url: absoluteUrl(`/categories/${group.id}`),
      lastModified: new Date('2026-12-26T00:00:00Z'),
    })),
    ...toolRegistry.map((tool) => ({
      url: absoluteUrl(`/tools/${tool.slug}`),
      lastModified: new Date(tool.lastReviewed),
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
  ];
}
