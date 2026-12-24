import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import type { EditionId } from '@/data/capsule';
import { EditionSwitcher } from './EditionSwitcher';
import type { DropOrigin } from './LiquidDropOverlay';

interface NavbarProps {
  scrolled: boolean;
  heroInk: 'dark' | 'light';
  editionId: EditionId;
  officialUrl: string;
  onChangeEdition: (id: EditionId, origin?: DropOrigin) => void;
}

const STORE_WEB_URL = 'https://snidel-store-web.vercel.app';

const NAV_LINKS = [
  { label: 'Lookbook', href: '#hero' },
  { label: 'Capsule', href: '#collections' },
  { label: 'Atelier', href: '#craft' },
  { label: 'Official', href: '#footer' },
] as const;

export function Navbar({
  scrolled,
  heroInk,
  editionId,
  officialUrl: _officialUrl,
  onChangeEdition,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (!dialog) return;
    if (mobileOpen && !dialog.open) {
      dialog.showModal();
    } else if (!mobileOpen && dialog.open) {
      dialog.close();
    }
  }, [mobileOpen]);

  // Fallback for browsers without <dialog closedby="any">
  const handleDialogClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    const dialog = mobileDialogRef.current;
    if (!dialog || e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      rect.top <= e.clientY &&
      e.clientY <= rect.top + rect.height &&
      rect.left <= e.clientX &&
      e.clientX <= rect.left + rect.width;
    if (!inside) setMobileOpen(false);
  };

  const inkClass = scrolled
    ? 'text-[#1F1B1A]'
    : heroInk === 'dark'
      ? 'text-[#1F1B1A]'
      : 'text-[#FAF7F2]';

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!href.startsWith('#')) return;
    const target = document.querySelector(href);
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      <nav
        aria-label="Primary navigation"
        className={`fixed top-0 right-0 left-0 z-50 flex items-center justify-between gap-4 transition-[background-color,backdrop-filter,border-color,padding,color] duration-400 ease-out ${
          scrolled
            ? 'border-b border-[#D4C9BC]/70 bg-[#FAF7F2]/88 px-6 py-3.5 backdrop-blur-xl backdrop-saturate-[160%] md:px-10 lg:px-14'
            : 'border-b border-transparent bg-transparent px-6 py-5 md:px-10 md:py-6 lg:px-14'
        } ${inkClass}`}
      >
        <a
          href="#hero"
          onClick={(e) => handleNavClick(e, '#hero')}
          className="shrink-0 font-display text-2xl font-medium tracking-[0.12em] uppercase transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current md:text-[1.65rem]"
        >
          SNIDEL <span className="font-light italic opacity-60">×</span> ASA &amp; RUKA
        </a>

        <div className="hidden items-center gap-6 lg:flex xl:gap-8">
          <EditionSwitcher variant="nav" editionId={editionId} onChange={onChangeEdition} />

          <ul className="flex items-center gap-6 xl:gap-7">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  onClick={(e) => handleNavClick(e, link.href)}
                  className="text-[11px] font-medium tracking-[0.22em] uppercase transition-opacity hover:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>

          <a
            href={STORE_WEB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#1F1B1A]/35 px-5 py-2 text-[11px] font-semibold tracking-[0.2em] uppercase transition-colors duration-200 hover:border-[#1F1B1A] hover:bg-[#1F1B1A] hover:text-[#FAF7F2] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
          >
            <span>Web Store</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <div className="flex items-center gap-3 lg:hidden">
          <a
            href={STORE_WEB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full border border-[#1F1B1A]/35 px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.16em] uppercase"
          >
            <span>Store</span>
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </a>
          <button
            type="button"
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(true)}
            className="cursor-pointer p-1.5"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </nav>

      {/* Mobile Navigation Drawer using native modal <dialog closedby="any"> */}
      <dialog
        ref={mobileDialogRef}
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-label="Mobile navigation"
        onClose={() => setMobileOpen(false)}
        onClick={handleDialogClick}
        className="editorial-dialog m-0 ml-auto h-dvh max-h-dvh w-full max-w-xs border-l border-[#D4C9BC] bg-[#FAF7F2] p-0 text-[#1F1B1A]"
      >
        <div className="flex h-full flex-col justify-between p-6">
          <div className="flex items-center justify-between border-b border-[#D4C9BC]/70 pb-4">
            <span className="font-display text-2xl font-medium tracking-[0.12em]">SNIDEL × BM</span>
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileOpen(false)}
              className="cursor-pointer rounded-full border border-[#D4C9BC] p-2 text-[#1F1B1A] transition-colors hover:border-[#1F1B1A] hover:bg-[#1F1B1A] hover:text-[#FAF7F2]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="pt-5">
            <span className="mb-2 block text-[10px] font-semibold tracking-[0.2em] text-[#7A6658] uppercase">
              Campaign Edition
            </span>
            <EditionSwitcher
              variant="nav"
              editionId={editionId}
              onChange={(id, origin) => {
                onChangeEdition(id, origin);
                setMobileOpen(false);
              }}
              className="w-full justify-between"
            />
          </div>

          <ul className="my-auto flex flex-col gap-5 py-6">
            {NAV_LINKS.map((link, idx) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  onClick={(e) => {
                    setMobileOpen(false);
                    handleNavClick(e, link.href);
                  }}
                  className="flex items-baseline justify-between border-b border-[#D4C9BC]/60 pb-3 font-display text-4xl font-normal tracking-wide text-[#1F1B1A] italic transition-colors hover:text-[#9E5A69]"
                >
                  <span>{link.label}</span>
                  <span className="font-sans text-xs font-medium not-italic tracking-[0.2em] text-[#7A6658]">
                    0{idx + 1}
                  </span>
                </a>
              </li>
            ))}
          </ul>

          <div className="space-y-3 border-t border-[#D4C9BC]/70 pt-4">
            <a
              href={STORE_WEB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#1F1B1A] px-4 py-2.5 text-[11px] font-semibold tracking-[0.18em] text-[#FAF7F2] uppercase"
            >
              <span>Open Web Store</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <p className="text-[10px] tracking-[0.18em] text-[#7A6658] uppercase">
              Unofficial Editorial Study · Tokyo
            </p>
          </div>
        </div>
      </dialog>
    </>
  );
}
