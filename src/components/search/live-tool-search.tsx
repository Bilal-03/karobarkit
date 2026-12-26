'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';

import { filterToolDirectory, normalizeSearchQuery, searchTools, type Tool } from '@/domain/discovery';
import {
  groupDisplayOrder,
  LEGACY_CATEGORY_TO_GROUP,
  taskGroups,
  type TaskGroup,
} from '@/domain/registry/presentation';

import { ToolCard } from '@/components/ui/tool-card';

type LiveToolSearchVariant = 'home' | 'page' | 'directory' | 'not-found';

const toolKinds = ['calculator', 'generator', 'worksheet', 'comparison', 'data-backed', 'ai-assisted'];
const executionModes = ['local', 'network'];
const regulatoryScopes = ['regulated', 'general'];

const decisionWorkbenchCard = {
  id: 'decision-workbench',
  href: '/decision-workbench',
  name: 'Decision Workbench',
  summary: 'Compare up to three price, discount, delivery cost and volume scenarios side by side.',
  categoryLabel: 'Pricing & Business',
  taskGroup: 'pricing-business' as TaskGroup,
  description: 'Compare up to 3 price and cost scenarios',
};

interface SearchParamReader {
  get(name: string): string | null;
}

export interface DirectorySearchState {
  query: string;
  group: string;
  kind: string;
  execution: string;
  regulated: string;
}

function allowedSearchParam(value: string | null, allowed: readonly string[]) {
  return value && allowed.includes(value) ? value : 'all';
}

export function parseDirectorySearchParams(searchParams: SearchParamReader): DirectorySearchState {
  const rawGroup = searchParams.get('group');
  const rawCategory = searchParams.get('category');
  const resolvedGroup =
    (rawGroup && LEGACY_CATEGORY_TO_GROUP[rawGroup]) ||
    (rawCategory && LEGACY_CATEGORY_TO_GROUP[rawCategory]) ||
    'all';

  return {
    group: resolvedGroup,
    query: (searchParams.get('q') ?? '').slice(0, 80),
    kind: allowedSearchParam(searchParams.get('type'), toolKinds),
    execution: allowedSearchParam(searchParams.get('execution'), executionModes),
    regulated: allowedSearchParam(searchParams.get('regulated'), regulatoryScopes),
  };
}

function formatSearchStateUrl(state: DirectorySearchState, includeDirectoryFilters: boolean) {
  const url = new URL(window.location.href);
  const trimmedQuery = state.query.slice(0, 80).trim();

  if (trimmedQuery) url.searchParams.set('q', trimmedQuery);
  else url.searchParams.delete('q');

  if (includeDirectoryFilters) {
    if (state.group && state.group !== 'all') url.searchParams.set('group', state.group);
    else url.searchParams.delete('group');
    url.searchParams.delete('category');
    if (state.kind !== 'all') url.searchParams.set('type', state.kind);
    else url.searchParams.delete('type');
    if (state.execution !== 'all') url.searchParams.set('execution', state.execution);
    else url.searchParams.delete('execution');
    if (state.regulated !== 'all') url.searchParams.set('regulated', state.regulated);
    else url.searchParams.delete('regulated');
  }

  return `${url.pathname}${url.search}${url.hash}`;
}

function updateSearchUrl(
  state: DirectorySearchState,
  includeDirectoryFilters: boolean,
  mode: 'push' | 'replace',
) {
  const nextUrl = formatSearchStateUrl(state, includeDirectoryFilters);
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextUrl === currentUrl) return;

  window.history[mode === 'push' ? 'pushState' : 'replaceState'](null, '', nextUrl);
}

function sortByGroupOrder(tools: readonly Tool[], groupId: TaskGroup) {
  const order = groupDisplayOrder[groupId] ?? [];
  return [...tools].sort((a, b) => {
    const ai = order.indexOf(a.slug);
    const bi = order.indexOf(b.slug);
    const rankA = ai === -1 ? 999 : ai;
    const rankB = bi === -1 ? 999 : bi;
    if (rankA !== rankB) return rankA - rankB;
    return a.name.localeCompare(b.name);
  });
}

function matchesDecisionWorkbench(query: string, group: string, kind: string, execution: string, regulated: string) {
  if (group !== 'all' && group !== 'pricing-business') return false;
  if (kind !== 'all' && kind !== 'comparison') return false;
  if (execution === 'network') return false;
  if (regulated === 'regulated') return false;
  const q = normalizeSearchQuery(query);
  if (!q) return true;
  const hay = normalizeSearchQuery(
    'decision workbench compare pricing scenarios profit margin break even sensitivity offers',
  );
  return q.split(' ').every((token) => hay.includes(token));
}

function renderCard(tool: Tool) {
  return (
    <ToolCard
      key={tool.id}
      href={`/tools/${tool.slug}`}
      name={tool.name}
      summary={tool.summary}
      taskGroup={tool.taskGroup}
      kind={tool.kind}
      presentation={tool.presentation}
      categoryLabel={tool.categoryLabel}
      lifecycle={tool.lifecycle}
      executionMode={tool.executionMode}
    />
  );
}

interface LiveToolSearchProps {
  id: string;
  tools: readonly Tool[];
  initialQuery?: string;
  initialGroup?: string;
  initialKind?: string;
  initialExecution?: string;
  initialRegulated?: string;
  variant: LiveToolSearchVariant;
}

export function LiveToolSearch({
  id,
  tools: availableTools,
  initialQuery = '',
  initialGroup = 'all',
  initialKind = 'all',
  initialExecution = 'all',
  initialRegulated = 'all',
  variant,
}: LiveToolSearchProps) {
  const [query, setQuery] = useState(initialQuery.slice(0, 80));
  const [group, setGroup] = useState(initialGroup);
  const [kind, setKind] = useState(initialKind);
  const [execution, setExecution] = useState(initialExecution);
  const [regulated, setRegulated] = useState(initialRegulated);
  const historyModeRef = useRef<'push' | 'replace'>('replace');

  const incomingFilters = JSON.stringify([
    initialQuery,
    initialGroup,
    initialKind,
    initialExecution,
    initialRegulated,
  ]);
  const [previousFilters, setPreviousFilters] = useState(incomingFilters);

  if (previousFilters !== incomingFilters) {
    setPreviousFilters(incomingFilters);
    setQuery(initialQuery.slice(0, 80));
    setGroup(initialGroup);
    setKind(initialKind);
    setExecution(initialExecution);
    setRegulated(initialRegulated);
  }

  const normalizedQuery = normalizeSearchQuery(query);
  const hasSecondaryFilters = [kind, execution, regulated].some((v) => v !== 'all');

  const tools = useMemo(() => {
    const searched = normalizedQuery ? searchTools(availableTools, query) : [...availableTools];
    if (variant !== 'directory') return searched;
    const filtered = filterToolDirectory(searched, {
      kind,
      execution,
      regulated,
      group,
    });
    if (!normalizedQuery && group !== 'all') {
      return sortByGroupOrder(filtered, group as TaskGroup);
    }
    return filtered;
  }, [availableTools, group, execution, kind, normalizedQuery, query, regulated, variant]);

  const includeWorkbench =
    variant === 'directory' && matchesDecisionWorkbench(query, group, kind, execution, regulated);

  useEffect(() => {
    if (variant !== 'directory' && variant !== 'page') return;

    const syncFromUrl = () => {
      const nextState = parseDirectorySearchParams(new URLSearchParams(window.location.search));
      setQuery(nextState.query);
      if (variant === 'directory') {
        setGroup(nextState.group);
        setKind(nextState.kind);
        setExecution(nextState.execution);
        setRegulated(nextState.regulated);
      }
    };

    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, [variant]);

  useEffect(() => {
    if (variant === 'home' || variant === 'not-found') return;
    updateSearchUrl({ query, kind, execution, regulated, group }, variant === 'directory', historyModeRef.current);
    historyModeRef.current = 'replace';
  }, [group, execution, kind, query, regulated, variant]);

  const handleQueryChange = (value: string) => {
    historyModeRef.current = 'replace';
    setQuery(value.slice(0, 80));
  };

  const handleGroupChange = (nextGroup: string) => {
    historyModeRef.current = 'push';
    setGroup(nextGroup);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (variant === 'home' || variant === 'not-found') return;
    event.preventDefault();
    historyModeRef.current = 'push';
    updateSearchUrl({ query, kind, execution, regulated, group }, variant === 'directory', 'push');
  };

  const resultsId = `${id}-results`;

  if (variant === 'directory') {
    const totalMatches = tools.length + (includeWorkbench ? 1 : 0);
    const showGroupedSections = group === 'all' && !normalizedQuery && !hasSecondaryFilters;
    return (
      <>
        <nav className="task-chips" aria-label="Tool categories">
          <button
            type="button"
            aria-pressed={group === 'all'}
            onClick={() => handleGroupChange('all')}
          >
            All tools
          </button>
          {taskGroups.map((item) => (
            <button
              type="button"
              key={item.id}
              aria-pressed={group === item.id}
              onClick={() => handleGroupChange(item.id)}
            >
              {item.name}
            </button>
          ))}
        </nav>
        <form className="directory-filters" action="/tools" method="get" onSubmit={handleSubmit}>
          <div>
            <label htmlFor={id} className="sr-only">
              Search tools
            </label>
            <input
              className="input"
              id={id}
              name="q"
              type="search"
              value={query}
              onChange={(event) => handleQueryChange(event.target.value)}
              placeholder="Search by name or task — e.g. invoice, GST, EMI, resize…"
              maxLength={80}
            />
          </div>
          {hasSecondaryFilters && (
            <p role="status">Filters from this link are applied. Choose Clear to see all tools.</p>
          )}
          {(query || group !== 'all' || hasSecondaryFilters) && (
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                handleQueryChange('');
                handleGroupChange('all');
                setKind('all');
                setExecution('all');
                setRegulated('all');
              }}
            >
              Clear
            </button>
          )}
          <button className="button button--secondary" type="submit">
            Search
          </button>
        </form>

        {group === 'billing-documents' && (
          <section id="workflow" className="workflow-strip" aria-label="Three-step billing workflow">
            <p className="eyebrow">Connected workflow</p>
            <div className="workflow-strip__steps">
              <Link href="/tools/quotation-generator">
                <strong>1. Quotation</strong>
                <span>Send an offer before work begins</span>
              </Link>
              <span aria-hidden="true" className="workflow-strip__arrow">
                →
              </span>
              <Link href="/tools/invoice-generator">
                <strong>2. Invoice / GST Invoice</strong>
                <span>Carry items forward and bill</span>
              </Link>
              <span aria-hidden="true" className="workflow-strip__arrow">
                →
              </span>
              <Link href="/tools/payment-receipt-generator">
                <strong>3. Payment receipt</strong>
                <span>Acknowledge money received</span>
              </Link>
            </div>
          </section>
        )}

        <div className="section live-search-results" id={resultsId}>
          <p className="result-count" aria-live="polite" aria-atomic="true">
            {totalMatches} tool{totalMatches === 1 ? '' : 's'}
            {normalizedQuery ? ` matching “${query.trim()}”` : ''}
          </p>

          {totalMatches === 0 ? (
            <div className="state-block state-block--empty">
              <strong>No tools match that search</strong>
              <p>Try a shorter word such as “invoice”, “GST”, “EMI”, “QR”, or “resize”.</p>
              <div className="inline-actions">
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => {
                    handleQueryChange('');
                    handleGroupChange('all');
                    setKind('all');
                    setExecution('all');
                    setRegulated('all');
                  }}
                >
                  Show all tools
                </button>
              </div>
            </div>
          ) : showGroupedSections ? (
            <div className="directory-groups">
              {taskGroups.map((item) => {
                const groupTools = sortByGroupOrder(
                  tools.filter((tool) => tool.taskGroup === item.id),
                  item.id,
                );
                const showWorkbenchHere = includeWorkbench && item.id === 'pricing-business';
                return (
                  <section key={item.id} className="directory-group" aria-labelledby={`group-${item.id}`}>
                    <div className="directory-group__head">
                      <div>
                        <h2 id={`group-${item.id}`}>{item.name}</h2>
                        <p>{item.description}</p>
                      </div>
                      <span className="result-count">
                        {groupTools.length + (showWorkbenchHere ? 1 : 0)} tools
                      </span>
                    </div>
                    <div className="tool-grid">
                      {groupTools.map(renderCard)}
                      {showWorkbenchHere ? (
                        <ToolCard
                          href={decisionWorkbenchCard.href}
                          name={decisionWorkbenchCard.name}
                          summary={decisionWorkbenchCard.summary}
                          taskGroup={decisionWorkbenchCard.taskGroup}
                          categoryLabel={decisionWorkbenchCard.categoryLabel}
                          presentation={{ description: decisionWorkbenchCard.description }}
                        />
                      ) : null}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="tool-grid">
              {tools.map(renderCard)}
              {includeWorkbench ? (
                <ToolCard
                  href={decisionWorkbenchCard.href}
                  name={decisionWorkbenchCard.name}
                  summary={decisionWorkbenchCard.summary}
                  taskGroup={decisionWorkbenchCard.taskGroup}
                  categoryLabel={decisionWorkbenchCard.categoryLabel}
                  presentation={{ description: decisionWorkbenchCard.description }}
                />
              ) : null}
            </div>
          )}
        </div>
      </>
    );
  }

  const isHome = variant === 'home';
  const isNotFound = variant === 'not-found';
  const previewMatches = tools.slice(0, 6);

  return (
    <>
      <form className="search-form" action="/tools" method="get" onSubmit={handleSubmit}>
        <label className={isHome || isNotFound ? 'sr-only' : 'sr-only'} htmlFor={id}>
          {isHome ? 'What do you need to do?' : 'Search tools'}
        </label>
        <div className="search-form__row">
          <input
            className="input"
            id={id}
            name="q"
            type="search"
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            maxLength={80}
            placeholder={
              isHome
                ? 'Search tools… e.g. invoice, GST, EMI, UPI QR'
                : isNotFound
                  ? 'Try invoice, GST or QR…'
                  : 'Try invoice, GST or profit…'
            }
          />
          <button className="button button--primary" type="submit">
            {isHome ? 'Search' : 'Search'}
          </button>
        </div>
      </form>
      {normalizedQuery ? (
        <div className="live-search-results live-search-results--preview" id={resultsId}>
          <p className="result-count" aria-live="polite" aria-atomic="true">
            {tools.length} matching tool{tools.length === 1 ? '' : 's'}
          </p>
          {previewMatches.length > 0 ? (
            <>
              <div className="tool-grid">{previewMatches.map(renderCard)}</div>
              {tools.length > previewMatches.length ? (
                <p className="inline-actions">
                  <Link className="text-link" href={`/tools?q=${encodeURIComponent(query.trim())}`}>
                    See all {tools.length} matches →
                  </Link>
                </p>
              ) : null}
            </>
          ) : (
            <p className="live-search-empty">No matching tools. Try invoice, receipt, GST, EMI, or QR.</p>
          )}
        </div>
      ) : null}
    </>
  );
}

export function DirectoryToolSearch({ id, tools }: { id: string; tools: readonly Tool[] }) {
  const searchParams = useSearchParams();
  const initialState = parseDirectorySearchParams(searchParams);

  return (
    <LiveToolSearch
      id={id}
      tools={tools}
      initialQuery={initialState.query}
      initialGroup={initialState.group}
      initialKind={initialState.kind}
      initialExecution={initialState.execution}
      initialRegulated={initialState.regulated}
      variant="directory"
    />
  );
}
