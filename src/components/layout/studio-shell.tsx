'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Search, Moon, Sun, Menu, X, CircleHelp, ArrowUpRight } from 'lucide-react';
import { BrandLockup } from './brand-lockup';
import { ToolIcon } from '@/components/ui/tool-icon';
import { MotionProvider } from '@/components/ui/studio-motion';
import { searchTools } from '@/domain/discovery';
import { getTaskGroupById, popularToolSlugs, taskGroups } from '@/domain/registry/presentation';
import type { ToolDiscoveryRecord } from '@/domain/registry/types';

const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/tools', label: 'All tools' },
  { href: '/workspace', label: 'Saved drafts' },
] as const;

export function StudioShell({
  children,
  tools,
}: {
  children: ReactNode;
  tools: readonly ToolDiscoveryRecord[];
}) {
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [dark, setDark] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const toolSlugMatch = /^\/tools\/([^/]+)$/.exec(pathname);
  const activeToolSlug = toolSlugMatch?.[1];
  const isKnownToolPage = Boolean(activeToolSlug && tools.some((t) => t.slug === activeToolSlug));
  const helpPath = isKnownToolPage ? `/tools/${activeToolSlug}/help` : '/faq';

  const popularTools = useMemo(() => {
    const bySlug = new Map(tools.map((tool) => [tool.slug, tool]));
    return popularToolSlugs
      .map((slug) => bySlug.get(slug))
      .filter((tool): tool is ToolDiscoveryRecord => Boolean(tool));
  }, [tools]);

  const results = query.trim() ? searchTools(tools, query).slice(0, 8) : popularTools;

  function openSearch() {
    previousFocusRef.current = document.activeElement as HTMLElement;
    setSearchOpen(true);
  }

  useEffect(() => {
    const frame = requestAnimationFrame(() => setDark(document.documentElement.dataset.theme === 'dark'));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (searchOpen) setSearchOpen(false);
        else openSearch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen]);

  function toggleTheme() {
    const next = !dark;
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    setDark(next);
    try {
      localStorage.setItem('kk-theme', next ? 'dark' : 'light');
    } catch {}
  }

  function isActiveNav(href: string) {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <MotionProvider>
      <div className="studio-shell topnav-shell">
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <header className="studio-toolbar topnav-header">
          <div className="topnav-inner">
            <div className="topnav-left">
              <Dialog.Root open={drawer} onOpenChange={setDrawer}>
                <Dialog.Trigger asChild>
                  <button
                    type="button"
                    className="icon-button mobile-drawer-trigger"
                    aria-label="Open navigation"
                  >
                    <Menu size={21} />
                  </button>
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="studio-overlay" />
                  <Dialog.Content className="studio-drawer">
                    <Dialog.Title className="sr-only">Navigation</Dialog.Title>
                    <Dialog.Description className="sr-only">
                      Jump to a page or tool category.
                    </Dialog.Description>
                    <Dialog.Close className="icon-button drawer-close" aria-label="Close navigation">
                      <X size={20} />
                    </Dialog.Close>
                    <Link
                      className="studio-brand"
                      href="/"
                      aria-label="KarobarKit home"
                      onClick={() => setDrawer(false)}
                    >
                      <BrandLockup compact />
                    </Link>
                    <nav className="studio-navigation" aria-label="Mobile primary navigation">
                      {navLinks.map((link) => (
                        <Link
                          key={link.href}
                          href={link.href}
                          aria-current={isActiveNav(link.href) ? 'page' : undefined}
                          onClick={() => setDrawer(false)}
                        >
                          <span>{link.label}</span>
                        </Link>
                      ))}
                    </nav>
                    <p className="nav-caption">Categories</p>
                    <nav className="studio-navigation drawer-categories" aria-label="Tool categories">
                      {taskGroups.map((group) => (
                        <Link
                          key={group.id}
                          href={`/tools?group=${group.id}`}
                          onClick={() => setDrawer(false)}
                        >
                          <span>{group.name}</span>
                        </Link>
                      ))}
                    </nav>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
              <Link className="topnav-brand" href="/" aria-label="KarobarKit home">
                <BrandLockup compact />
              </Link>
              <nav className="topnav-links" aria-label="Primary navigation">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={isActiveNav(link.href) ? 'page' : undefined}
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>
            </div>
            <div className="topnav-actions">
              <button
                type="button"
                className="toolbar-search"
                onClick={openSearch}
                aria-label="Find a tool"
              >
                <Search size={18} />
                <span className="toolbar-search__label">Find a tool</span>
                <kbd>⌘ K</kbd>
              </button>
              <button
                type="button"
                className="icon-button"
                onClick={toggleTheme}
                aria-label={dark ? 'Use light theme' : 'Use dark theme'}
              >
                {dark ? <Sun size={19} /> : <Moon size={19} />}
              </button>
              <Link className="toolbar-help" href={helpPath} aria-label={isKnownToolPage ? 'Tool help' : 'Help'}>
                <CircleHelp size={18} />
                <span>Help</span>
              </Link>
            </div>
          </div>
        </header>
        <main
          id="main-content"
          className={isKnownToolPage ? 'studio-content is-workspace' : 'studio-content'}
        >
          {children}
        </main>
        <footer className="site-footer-simple">
          <div className="container site-footer-simple__grid">
            <div>
              <Link className="topnav-brand" href="/" aria-label="KarobarKit home">
                <BrandLockup compact />
              </Link>
              <p className="site-footer-simple__tagline">
                Simple, privacy-first business tools for India.
              </p>
            </div>
            <div className="site-footer-simple__cols">
              <div>
                <p className="footer-heading">Toolkit</p>
                <Link href="/tools">All tools</Link>
                <Link href="/workspace">Saved drafts</Link>
                <Link href="/decision-workbench">Compare pricing</Link>
              </div>
              <div>
                <p className="footer-heading">Help &amp; trust</p>
                <Link href="/faq">FAQ</Link>
                <Link href="/methodology">Methodology</Link>
                <Link href="/sources">Sources</Link>
                <Link href="/report-an-error">Report an error</Link>
              </div>
              <div>
                <p className="footer-heading">About</p>
                <Link href="/about">About KarobarKit</Link>
                <Link href="/contact">Contact</Link>
                <Link href="/privacy">Privacy</Link>
                <Link href="/terms">Terms</Link>
                <Link href="/disclaimer">Disclaimer</Link>
              </div>
            </div>
          </div>
        </footer>
        <Dialog.Root open={searchOpen} onOpenChange={setSearchOpen}>
          <Dialog.Portal>
            <Dialog.Overlay className="studio-overlay" />
            <Dialog.Content
              className="studio-search-dialog"
              onOpenAutoFocus={(event) => {
                event.preventDefault();
                searchInputRef.current?.focus();
              }}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                previousFocusRef.current?.focus();
              }}
            >
              <Dialog.Title>Find a tool</Dialog.Title>
              <Dialog.Description className="sr-only">
                Search by tool name or business task. Use Tab to move through results.
              </Dialog.Description>
              <Dialog.Close className="icon-button dialog-close" aria-label="Close search">
                <X size={20} />
              </Dialog.Close>
              <div className="command-input">
                <Search size={20} />
                <input
                  ref={searchInputRef}
                  aria-label="Search all tools"
                  placeholder="Try invoice, GST, EMI, or resize…"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  maxLength={80}
                />
              </div>
              <p className="command-section-label">
                {query.trim() ? 'Matching tools' : 'Popular tools'}
              </p>
              <div className="command-results">
                {results.length ? (
                  results.map((tool) => {
                    const groupName = getTaskGroupById(tool.taskGroup)?.name ?? tool.categoryLabel;
                    const desc =
                      tool.presentation?.description ?? tool.summary.split('. ')[0].replace(/\.$/, '');
                    return (
                      <Link href={`/tools/${tool.slug}`} key={tool.id} onClick={() => setSearchOpen(false)}>
                        <ToolIcon category={tool.taskGroup ?? tool.category} />
                        <span>
                          {tool.name}
                          <small>
                            {groupName} · {desc}
                          </small>
                        </span>
                        <ArrowUpRight size={16} />
                      </Link>
                    );
                  })
                ) : (
                  <p className="command-empty">No matches. Try a shorter word like invoice, GST, or QR.</p>
                )}
              </div>
              <Link
                className="command-all"
                href={query.trim() ? `/tools?q=${encodeURIComponent(query.trim())}` : '/tools'}
                onClick={() => setSearchOpen(false)}
              >
                {query.trim() ? `See all results for “${query.trim()}”` : 'Browse all tools'}{' '}
                <ArrowUpRight size={16} />
              </Link>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </MotionProvider>
  );
}
