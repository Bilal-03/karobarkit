import { redirect } from 'next/navigation';

interface SearchPageProps {
  searchParams?: Promise<{ q?: string }>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = searchParams ? await searchParams : {};
  const query = typeof params.q === 'string' ? params.q.slice(0, 80).trim() : '';
  redirect(query ? `/tools?q=${encodeURIComponent(query)}` : '/tools');
}
