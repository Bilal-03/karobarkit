'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { readWorkspace, type Workspace, type DraftKind } from '@/domain/workspace';
export function draftHref(id: string, kind: DraftKind) {
  return `/tools/${kind === 'receipt' ? 'payment-receipt' : kind}-generator?draft=${encodeURIComponent(id)}`;
}
export function SavedDrafts({ compact = false }: { compact?: boolean }) {
  const [drafts, setDrafts] = useState<Workspace['drafts']>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        setDrafts(readWorkspace().drafts);
      } catch {
        setError(true);
      } finally {
        setLoaded(true);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  if (compact && !error && (!loaded || drafts.length === 0)) {
    return (
      <p className="home-drafts-quiet">
        Have saved work on this device? <Link href="/workspace">Open saved drafts →</Link>
      </p>
    );
  }
  return (
    <>
      <h2>Saved drafts on this device</h2>
      {error ? (
        <p role="status">
          Saved drafts could not be read. <Link href="/workspace">Open recovery options →</Link>
        </p>
      ) : drafts.length ? (
        <ul className="saved-draft-list">
          {(compact ? drafts.slice(-3).reverse() : drafts).map((d) => (
            <li key={d.id}>
              <Link href={draftHref(d.id, d.kind)}>{d.name}</Link> <span>· {d.kind}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p>No drafts yet. Choose Save draft while preparing a quotation, invoice or receipt.</p>
      )}
      <Link className="text-link" href="/workspace">
        Manage saved drafts →
      </Link>
    </>
  );
}
