import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { type CapsuleLook } from '@/data/capsule';
import { gsap, GSAP_EDITORIAL_EASE, prefersReducedMotion, useGSAP } from '@/lib/motion';
import { EditorialMediaFrame } from './EditorialMediaFrame';

interface HeroCarouselProps {
  looks: CapsuleLook[];
  officialUrl: string;
  activeIndex: number;
  onChangeIndex: (index: number) => void;
  onQuickView: (look: CapsuleLook) => void;
}

export function HeroCarousel({
  looks,
  officialUrl: _officialUrl,
  activeIndex,
  onChangeIndex,
  onQuickView,
}: HeroCarouselProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const textGroupRef = useRef<HTMLDivElement>(null);
  const prevIndexRef = useRef<number>(activeIndex);
  const touchStartX = useRef<number | null>(null);
  const [dotsHidden, setDotsHidden] = useState(false);

  const activeLook = looks[activeIndex] ?? looks[0];
  const isDarkInk = activeLook.heroInkClass === 'dark';

  const stepSlide = useCallback(
    (delta: number) => {
      const next = (activeIndex + delta + looks.length) % looks.length;
      onChangeIndex(next);
    },
    [activeIndex, looks.length, onChangeIndex]
  );

  // Initial slide positioning + mount text stagger
  useGSAP(
    () => {
      const reduced = prefersReducedMotion();
      slideRefs.current.forEach((el, idx) => {
        if (!el) return;
        gsap.set(el, {
          xPercent: idx === activeIndex ? 0 : 100,
          zIndex: idx === activeIndex ? 10 : 1,
          autoAlpha: idx === activeIndex ? 1 : 0,
        });
      });

      const revealItems = textGroupRef.current?.querySelectorAll('.hero-reveal-item');
      if (revealItems && revealItems.length > 0 && !reduced) {
        gsap.fromTo(
          revealItems,
          { yPercent: 115, skewY: 7, transformOrigin: '0% 50%' },
          {
            yPercent: 0,
            skewY: 0,
            duration: 0.78,
            stagger: 0.08,
            ease: GSAP_EDITORIAL_EASE,
            clearProps: 'transform',
          }
        );
      }
    },
    { scope: sectionRef, dependencies: [] }
  );

  // GSAP slide wipe + skewed masked text reveal on slide change
  useEffect(() => {
    const prevIdx = prevIndexRef.current;
    if (prevIdx === activeIndex) return;

    const direction = activeIndex > prevIdx ? 1 : -1;
    const prevSlide = slideRefs.current[prevIdx];
    const nextSlide = slideRefs.current[activeIndex];
    const reduced = prefersReducedMotion();

    prevIndexRef.current = activeIndex;

    if (reduced) {
      slideRefs.current.forEach((el, idx) => {
        if (!el) return;
        gsap.set(el, {
          xPercent: idx === activeIndex ? 0 : 100,
          zIndex: idx === activeIndex ? 10 : 1,
          autoAlpha: idx === activeIndex ? 1 : 0,
        });
      });
      return;
    }

    if (prevSlide && nextSlide) {
      gsap.killTweensOf([prevSlide, nextSlide]);

      gsap.set(prevSlide, { zIndex: 5, autoAlpha: 1 });
      gsap.set(nextSlide, {
        xPercent: direction * 100,
        zIndex: 10,
        autoAlpha: 1,
      });

      const tl = gsap.timeline();
      tl.to(
        nextSlide,
        {
          xPercent: 0,
          duration: 0.72,
          ease: GSAP_EDITORIAL_EASE,
        },
        0
      ).to(
        prevSlide,
        {
          xPercent: -direction * 22,
          duration: 0.72,
          ease: GSAP_EDITORIAL_EASE,
          onComplete: () => {
            gsap.set(prevSlide, { xPercent: 100, zIndex: 1, autoAlpha: 0 });
          },
        },
        0
      );

      // Subtle Ken Burns settle on incoming hero portrait
      const incomingImg = nextSlide.querySelector('.hero-media-img');
      if (incomingImg) {
        gsap.fromTo(
          incomingImg,
          { scale: 1.07 },
          { scale: 1, duration: 0.95, ease: GSAP_EDITORIAL_EASE }
        );
      }
    }

    // Skewed masked text reveal stagger: eyebrow -> brand -> tagline -> meta/CTAs
    const revealItems = textGroupRef.current?.querySelectorAll('.hero-reveal-item');
    if (revealItems && revealItems.length > 0) {
      gsap.killTweensOf(revealItems);
      gsap.fromTo(
        revealItems,
        { yPercent: 115, skewY: 7, transformOrigin: '0% 50%' },
        {
          yPercent: 0,
          skewY: 0,
          duration: 0.72,
          stagger: 0.075,
          delay: 0.06,
          ease: GSAP_EDITORIAL_EASE,
          clearProps: 'transform',
        }
      );
    }
  }, [activeIndex]);

  useEffect(() => {
    if (looks.length <= 1 || prefersReducedMotion()) return;

    const intervalId = window.setInterval(() => stepSlide(1), 3000);
    return () => window.clearInterval(intervalId);
  }, [looks.length, stepSlide]);

  // Hide fixed hero dots once scrolled past #hero
  useEffect(() => {
    const onScroll = () => {
      setDotsHidden(window.scrollY > window.innerHeight * 0.65);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (window.scrollY > window.innerHeight * 0.65) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepSlide(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepSlide(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepSlide]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    if (Math.abs(diff) > 48) {
      stepSlide(diff > 0 ? 1 : -1);
    }
    touchStartX.current = null;
  };

  const scrollToCollections = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    document.getElementById('collections')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      ref={sectionRef}
      id="hero"
      aria-label="SNIDEL × ASA & RUKA Holiday Lookbook Hero"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative h-dvh min-h-[680px] w-full overflow-hidden border-b border-[#D4C9BC]/60"
      style={{ backgroundColor: activeLook.heroBgHex }}
    >
      {/* 4 Stacked Full-Viewport Slides (GSAP horizontal wipe) */}
      {looks.map((look, idx) => {
        const active = idx === activeIndex;
        return (
          <div
            key={look.id}
            ref={(el) => {
              slideRefs.current[idx] = el;
            }}
            aria-hidden={!active}
            className="hero-slide absolute inset-0 will-change-transform"
          >
            <EditorialMediaFrame
              look={look}
              variant="hero"
              priority={idx === 0 ? 'high' : 'auto'}
            />
          </div>
        );
      })}

      {/* Left-aligned SNIDEL Editorial Typography Overlay */}
      <div
        ref={textGroupRef}
        className={`relative z-20 flex h-full w-full flex-col justify-end px-6 pt-20 pb-28 transition-colors duration-350 md:justify-center md:px-14 md:pb-20 lg:max-w-[54%] ${
          isDarkInk ? 'text-[#1F1B1A]' : 'text-[#FAF7F2]'
        }`}
      >
        <div className="overflow-hidden">
          <span className="hero-reveal-item block text-[11px] font-medium tracking-[0.26em] text-[#7A6658] uppercase">
            {activeLook.eyebrow}
          </span>
        </div>

        <div className="mt-2 overflow-hidden">
          <h1
            className="hero-reveal-item font-display font-normal leading-[0.88] tracking-[0.04em] uppercase"
            style={{ fontSize: 'clamp(4.4rem, 11.5vw, 10.5rem)' }}
          >
            SNIDEL
          </h1>
        </div>

        <div className="mt-4 overflow-hidden">
          <p
            className="hero-reveal-item font-display leading-[1.08] tracking-[0.02em]"
            style={{ fontSize: 'clamp(1.65rem, 2.8vw, 2.75rem)' }}
          >
            <span className="font-normal uppercase">{activeLook.taglineLine1}</span>{' '}
            <span className="font-light italic text-[#7A6658]">{activeLook.taglineLine2}</span>
          </p>
        </div>

        <div className="mt-3 overflow-hidden">
          <p className="hero-reveal-item max-w-md text-xs leading-relaxed text-[#4A4340] sm:text-sm">
            {activeLook.titleLine1} {activeLook.titleLine2} ·{' '}
            <span className="font-semibold text-[#1F1B1A]">{activeLook.editLabel}</span>
          </p>
        </div>

        <div className="mt-8 overflow-hidden">
          <div className="hero-reveal-item flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => onQuickView(activeLook)}
              className="cursor-pointer rounded-full border border-[#1F1B1A] bg-[#1F1B1A] px-8 py-3.5 text-[11px] font-semibold tracking-[0.22em] text-[#FAF7F2] uppercase transition-colors duration-250 hover:border-[#7A6658] hover:bg-[#7A6658] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1F1B1A]"
            >
              Inspect Look
            </button>

            <a
              href="https://snidel-store-web.vercel.app/shop"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 border-b border-[#1F1B1A]/60 pb-1 text-[11px] font-semibold tracking-[0.22em] text-[#1F1B1A] uppercase transition-[opacity,border-color] duration-200 hover:border-[#1F1B1A] hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1F1B1A]"
            >
              <span>Shop Collection</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>

      {/* Bottom-left slide index (01 — 04) + Prev/Next controls */}
      <div className="absolute bottom-8 left-6 z-20 flex items-center gap-5 text-[#1F1B1A] transition-colors duration-350 md:left-14">
        <span className="text-xs font-medium tracking-[0.26em] uppercase tabular-nums">
          {activeLook.index} — 0{looks.length}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous editorial look"
            onClick={() => stepSlide(-1)}
            className="cursor-pointer rounded-full border border-[#1F1B1A]/25 bg-[#FAF7F2]/60 px-3 py-1 text-[10px] font-semibold tracking-[0.18em] text-[#1F1B1A] uppercase backdrop-blur-xs transition-colors hover:border-[#1F1B1A] hover:bg-[#1F1B1A] hover:text-[#FAF7F2]"
          >
            Prev
          </button>
          <button
            type="button"
            aria-label="Next editorial look"
            onClick={() => stepSlide(1)}
            className="cursor-pointer rounded-full border border-[#1F1B1A]/25 bg-[#FAF7F2]/60 px-3 py-1 text-[10px] font-semibold tracking-[0.18em] text-[#1F1B1A] uppercase backdrop-blur-xs transition-colors hover:border-[#1F1B1A] hover:bg-[#1F1B1A] hover:text-[#FAF7F2]"
          >
            Next
          </button>
        </div>
      </div>

      {/* Fixed right-center vertical progress dots (hides past #hero) */}
      <div
        role="tablist"
        aria-label="Select editorial look"
        className={`fixed top-1/2 right-5 z-40 flex -translate-y-1/2 flex-col gap-4 transition-[opacity,visibility] duration-400 md:right-10 ${
          dotsHidden ? 'pointer-events-none invisible opacity-0' : 'visible opacity-100'
        }`}
      >
        {looks.map((look, idx) => {
          const active = idx === activeIndex;
          return (
            <button
              key={look.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`Show Look ${look.index}: ${look.titleLine1} ${look.titleLine2}`}
              onClick={() => onChangeIndex(idx)}
              className={`h-2 w-2 cursor-pointer rounded-full transition-[opacity,transform,background-color] duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1F1B1A] ${
                active
                  ? 'scale-150 bg-[#1F1B1A] opacity-100'
                  : 'bg-[#7A6658] opacity-35 hover:opacity-75'
              }`}
            />
          );
        })}
      </div>

      {/* Bottom-right vertical SCROLL indicator */}
      <a
        href="#collections"
        onClick={scrollToCollections}
        aria-label="Scroll to The Drop Sheet"
        className="absolute right-5 bottom-8 z-20 hidden flex-col items-center gap-3 text-[#1F1B1A] transition-colors duration-350 md:right-9 md:flex"
      >
        <span className="writing-vertical-down text-[10px] font-medium tracking-[0.28em] text-[#7A6658] uppercase">
          Scroll
        </span>
        <span className="relative h-14 w-px overflow-hidden bg-[#1F1B1A]/20">
          <span className="animate-scroll-drop absolute inset-0 bg-[#1F1B1A]" />
        </span>
      </a>
    </section>
  );
}
