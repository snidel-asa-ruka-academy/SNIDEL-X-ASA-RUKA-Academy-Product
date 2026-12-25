import { useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { gsap, GSAP_EDITORIAL_EASE, prefersReducedMotion, useGSAP } from '@/lib/motion';

interface TypeCollisionCtaProps {
  officialUrl?: string;
  eyebrow?: string;
}

export function TypeCollisionCta({
  officialUrl: _officialUrl,
  eyebrow = 'AW26 · MY SELECT — Editorial Tribute',
}: TypeCollisionCtaProps) {
  const sectionRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;

      const words = [
        { selector: '.cta-word-1', fromX: -72, toRotate: -3 },
        { selector: '.cta-word-2', fromX: 72, toRotate: 2.5 },
        { selector: '.cta-word-3', fromX: -56, toRotate: -1.5 },
        { selector: '.cta-word-4', fromX: 48, toRotate: 1 },
      ];

      words.forEach((w, idx) => {
        gsap.fromTo(
          w.selector,
          { x: w.fromX, y: 24, opacity: 0, rotate: 0 },
          {
            x: 0,
            y: 0,
            opacity: 1,
            rotate: w.toRotate,
            duration: 0.85,
            delay: idx * 0.08,
            ease: GSAP_EDITORIAL_EASE,
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 76%',
              once: true,
            },
          }
        );
      });

      gsap.fromTo(
        '.cta-sticker-parallax',
        { y: 36 },
        {
          y: -36,
          ease: 'none',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        }
      );
    },
    { scope: sectionRef, dependencies: [] }
  );

  return (
    <section
      ref={sectionRef}
      id="cta"
      aria-label="SNIDEL Web Storefront Link"
      className="relative flex min-h-dvh flex-col justify-between overflow-hidden bg-[#FAF7F2] px-[5vw] py-16"
    >
      {/* Background rotating delicate atelier star */}
      <span
        aria-hidden="true"
        className="animate-star-spin text-stroke-footer pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-display leading-none opacity-40 select-none"
        style={{ fontSize: 'clamp(16rem, 36vw, 34rem)' }}
      >
        ✦
      </span>

      {/* Top eyebrow */}
      <div className="relative z-10 flex items-center justify-between text-[11px] font-medium tracking-[0.26em] text-[#7A6658] uppercase">
        <span>{eyebrow}</span>
        <span className="hidden sm:inline">SNIDEL × BABYMONSTER</span>
      </div>

      {/* Type Collision Typography Stage */}
      <div className="relative z-10 my-auto py-16">
        <div className="flex flex-col gap-3 sm:gap-5">
          <div className="flex items-center justify-between">
            <span
              className="cta-word-1 inline-block font-display font-normal leading-[0.86] tracking-[0.02em] text-[#1F1B1A] uppercase will-change-transform"
              style={{ fontSize: 'clamp(3.8rem, 10.5vw, 9.5rem)' }}
            >
              DRESS
            </span>
            <span
              aria-hidden="true"
              className="animate-star-spin hidden text-5xl text-[#C88D99] sm:inline-block md:text-7xl"
            >
              ✦
            </span>
          </div>

          <div className="flex justify-end">
            <span
              className="cta-word-2 text-stroke-footer inline-block font-display font-light italic leading-[0.86] tracking-[0.02em] uppercase will-change-transform"
              style={{ fontSize: 'clamp(3.8rem, 10.5vw, 9.5rem)' }}
            >
              FOR THE
            </span>
          </div>

          <div className="flex items-center justify-center gap-4">
            <span aria-hidden="true" className="text-3xl text-[#C88D99] sm:text-5xl">
              ✦
            </span>
            <span
              className="cta-word-3 inline-block font-display font-normal leading-[0.86] tracking-[0.02em] text-[#9E5A69] uppercase will-change-transform"
              style={{ fontSize: 'clamp(3.8rem, 10.5vw, 9.5rem)' }}
            >
              SPOTLIGHT
            </span>
          </div>

          <div className="flex justify-center">
            <span
              className="cta-word-4 inline-block font-display font-light italic leading-[0.86] tracking-[0.02em] text-[#1F1B1A] uppercase will-change-transform"
              style={{ fontSize: 'clamp(3.8rem, 10.5vw, 9.5rem)' }}
            >
              TONIGHT.
            </span>
          </div>
        </div>

        {/* SNIDEL Editorial Seal External CTA */}
        <div className="cta-sticker-parallax mt-10 flex justify-center sm:mt-8">
          <a
            href="https://snidel-store-web.vercel.app/shop"
            target="_blank"
            rel="noopener noreferrer"
            className="snidel-seal animate-sticker-wobble inline-flex items-center gap-3 rounded-full border border-[#1F1B1A] bg-[#1F1B1A] px-11 py-4 text-xs font-semibold tracking-[0.24em] text-[#FAF7F2] uppercase transition-[background-color,border-color,transform] duration-300 hover:scale-105 hover:border-[#9E5A69] hover:bg-[#9E5A69] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1F1B1A]"
          >
            <span>Visit Web Store</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Bottom Colophon Line */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#D4C9BC] pt-6 text-[11px] font-medium tracking-[0.22em] text-[#7A6658] uppercase">
        <span>04 / 04 · End of Editorial</span>
        <span>Non-Commercial Portfolio Study · Official Credit in Footer</span>
      </div>
    </section>
  );
}
