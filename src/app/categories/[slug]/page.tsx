import { notFound, redirect } from 'next/navigation';

import { LEGACY_CATEGORY_TO_GROUP, taskGroups } from '@/domain/registry/presentation';

interface CategoryRouteProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return [
    ...new Set([...taskGroups.map((group) => group.id), ...Object.keys(LEGACY_CATEGORY_TO_GROUP)]),
  ].map((slug) => ({ slug }));
}

export default async function CategoryPage({ params }: CategoryRouteProps) {
  const { slug } = await params;
  const targetGroup = LEGACY_CATEGORY_TO_GROUP[slug];
  if (!targetGroup) notFound();
  redirect(`/tools?group=${targetGroup}`);
}
