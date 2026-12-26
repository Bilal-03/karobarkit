'use client';
export function DocumentExampleActions({
  example,
  onExample,
  onStart,
}: {
  example: boolean;
  onExample: () => void;
  onStart: () => void;
}) {
  return (
    <div className="document-example-actions">
      {example ? (
        <div className="example-banner" role="status">
          <span>Viewing example data · Clear example to download or save.</span>
          <button type="button" className="button button--secondary" onClick={onStart}>
            Clear &amp; start mine
          </button>
        </div>
      ) : (
        <button type="button" className="example-button" onClick={onExample}>
          Fill example
        </button>
      )}
    </div>
  );
}

export function detachDraftReference() {
  const url = new URL(window.location.href);
  url.searchParams.delete('draft');
  window.history.replaceState(null, '', `${url.pathname}${url.search}`);
}
