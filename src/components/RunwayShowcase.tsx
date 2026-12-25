import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { EditionId } from '@/data/capsule';
import { buildRunwayCatalog } from '@/data/runway-catalog';
import { EditionSwitcher } from './EditionSwitcher';
import type { DropOrigin } from './LiquidDropOverlay';
import '../runway/styles.css';
import '../styles/runway-snidel-theme.css';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'runway-section': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        'data-feel'?: string;
        'data-style'?: string;
        'data-mstyle'?: string;
        'data-autoplay'?: string;
        'data-speed'?: string;
        'data-after-add'?: string;
        'data-msg-choose'?: string;
        'data-msg-error'?: string;
        'data-msg-soldout'?: string;
      };
    }
  }
}

interface RunwayShowcaseProps {
  editionId: EditionId;
  onChangeEdition: (id: EditionId, origin?: DropOrigin) => void;
}

const money = (value: number) => new Intl.NumberFormat('vi-VN', {
  style: 'currency', currency: 'VND', maximumFractionDigits: 0,
}).format(value);
const pad = (value: number) => String(value).padStart(2, '0');

function RunwayWebSection({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

const MemoizedRunwayWebSection = memo(RunwayWebSection, () => true);

function RunwayShowcaseComponent({ editionId, onChangeEdition }: RunwayShowcaseProps) {
  const catalog = useMemo(() => buildRunwayCatalog(editionId), [editionId]);
  const scopeRef = useRef<HTMLDivElement>(null);
  const [readyEdition, setReadyEdition] = useState<EditionId | null>(null);

  useEffect(() => {
    let active = true;
    void import('../runway/main.js').then(({ initRunway }) => {
      if (!active) return;
      initRunway(catalog);
      setReadyEdition(editionId);
      scopeRef.current?.querySelectorAll('runway-section').forEach((section) => {
        section.setAttribute('data-catalog-ready', editionId);
      });
    });
    return () => { active = false; };
  }, [editionId, catalog]);

  return (
    <section id="collections" className="bg-[#FAF7F2] pt-24 pb-20">
      <div className="drop-header grid grid-cols-1 items-end gap-6 px-[5vw] pb-14 md:grid-cols-[1fr_1.35fr_1.15fr]">
        <div>
          <span className="block text-[11px] font-medium tracking-[0.26em] text-[#7A6658] uppercase">AW26 · Runway · Issue {editionId}</span>
          <p className="mt-2 max-w-xs text-xs leading-relaxed text-[#4A4340]">{`${catalog.looks.length} looks, styled head to toe. Explore the runway and discover each piece.`}</p>
        </div>
        <h2 className="font-display text-[#1F1B1A] font-normal leading-[0.88] tracking-[0.02em] uppercase md:text-center" style={{ fontSize: 'clamp(3.3rem, 6.2vw, 5.8rem)' }}>
          The <span className="font-light italic text-[#7A6658]">Runway</span>
        </h2>
        <div className="flex flex-col items-start gap-3.5 md:items-end">
          <div className="flex items-baseline gap-3"><span className="font-display text-5xl text-[#9E5A69] tabular-nums">{pad(catalog.looks.length)}</span><span className="text-[11px] tracking-[0.2em] text-[#7A6658] uppercase">Curated Looks</span></div>
          <EditionSwitcher variant="section" editionId={editionId} onChange={onChangeEdition} />
        </div>
      </div>
      <div className="rw-scope" ref={scopeRef}>
        <button id="open-bag" type="button" aria-label="Open styling bag"><span>Styling bag</span> <span data-cart-count>0</span></button>
        {readyEdition === editionId && <MemoizedRunwayWebSection key={editionId}><runway-section className="rw rw--add-icon rw--popup rw--list has-dividers has-border" data-feel="balanced" data-style="ring" data-mstyle="classic" data-autoplay="true" data-speed="5000" data-after-add="stay" data-msg-choose="Choose a size for: [items]" data-msg-error="Could not add to bag. Please try again." data-msg-soldout="Sold out">
          <div className="rw__sticky"><div className="rw__grid"><div className="rw__left">
            <div className="rw__head"><div className="rw__intro"><h2 className="rw__title">Try the Look.</h2><p className="rw__sub">{`${catalog.looks.length} looks, styled head to toe. Tap a pin to see the piece.`}</p></div><span className="rw__sr" aria-live="polite" aria-atomic="true" data-rw-live /></div>
            <div className="rw__stage" data-rw-stage tabIndex={0} role="region" aria-roledescription="carousel" aria-label="Runway looks — use arrow keys or swipe to change look">
              <div className="rw__actors" data-rw-actors>{catalog.looks.map((look, index) => <div className="rw__model" data-rw-model data-index={index} aria-hidden="true" key={look.name}><span className="rw__shadow" aria-hidden="true"/><div className="rw__figure" style={{ '--rw-ar': '0.5625' } as CSSProperties}><div className="rw__art"><img src={look.image.replace('-1080.webp', '-640.webp')} srcSet={`${look.image.replace('-1080.webp', '-640.webp')} 640w, ${look.image} 1080w`} sizes="(min-width: 750px) 420px, 320px" loading="eager" decoding="async" width="1080" height="1920" draggable={false} data-model-image alt={look.name}/><button type="button" className="rw__hit" data-rw-go={index} aria-label={`Look ${index + 1}: ${look.name}`} tabIndex={-1}/></div></div></div>)}</div>
              <div className="rw__heroes" data-rw-heroes>{catalog.looks.map((look, index) => <div className={`rw__hero${index === 0 ? ' is-on' : ''}`} data-rw-hero data-index={index} data-name={look.name} data-label={`Look ${index + 1}: ${look.name}`} data-probe={look.image} aria-hidden={index !== 0} key={look.name}><div className="rw__morph"><span className="rw__shadow" aria-hidden="true"/><div className="rw__figure" style={{ '--rw-ar': '0.5625' } as CSSProperties}><div className="rw__art"><img src={look.image} loading="eager" decoding="async" width="1080" height="1920" draggable={false} data-model-image alt={look.name}/><button type="button" className="rw__zoom" data-rw-zoom aria-label={`View look: ${look.name}`} tabIndex={index === 0 ? 0 : -1}/><div className="rw__pins">{look.pins.map((pin) => <button type="button" className="rw__pin" data-rw-pin={pin.pin} data-tip={pin.label} style={{ left: `${pin.x}%`, top: `${pin.y}%`, '--pi': pin.pin } as CSSProperties} aria-label={`${pin.pin}: ${pin.label}`} tabIndex={-1} key={pin.pin}><span className="rw__pin-dot">{pin.pin}</span></button>)}</div></div></div></div></div>)}</div>
              <span className="rw__sweep" aria-hidden="true"/><span className="rw__cursor" data-rw-cursor aria-hidden="true"><span className="rw__cursor-in"><span className="rw__cursor-label rw__cursor-drag">Drag</span><span className="rw__cursor-label rw__cursor-view">View</span></span></span><span className="rw__walk" aria-hidden="true"><span className="rw__walk-line"/></span>
            </div>
            <div className="rw__controls"><button type="button" className="rw__icon" data-rw-prev aria-label="Previous look">←</button><div className="rw__ticks">{catalog.looks.map((look, index) => <button type="button" className="rw__tick" data-rw-tick={index} aria-current={index === 0} aria-label={`Look ${index + 1}: ${look.name}`} key={look.name}><span className="rw__tick-bar"/><span className="rw__tick-label">{pad(index + 1)}<span className="rw__tick-name">&nbsp;&nbsp;{look.name}</span></span></button>)}</div><button type="button" className="rw__icon rw__auto" data-rw-auto aria-pressed="false" aria-label="Autoplay">▶</button><button type="button" className="rw__icon" data-rw-next aria-label="Next look">→</button></div>
            <div className="rw__lb" data-rw-lb data-word="Look" role="region" aria-label="View look" aria-hidden="true"><div className="rw__lb-stage" data-rw-lb-stage/><div className="rw__lb-top"><p className="rw__lb-cap"><span className="rw__lb-kicker" data-rw-lb-kicker/><span className="rw__lb-name" data-rw-lb-name/></p><button type="button" className="rw__lb-close" data-rw-zoom-close aria-label="Close">×</button></div><p className="rw__lb-hint">Tap a dot to shop the piece</p></div>
          </div>
          <aside className="rw__panel has-rule"><div className="rw__panel-inner"><div className="rw__panel-head"><h3 className="rw__panel-title">In this look</h3><span className="rw__label" data-rw-pieces>{catalog.looks[0]?.products.length === 1 ? '1 piece' : `${catalog.looks[0]?.products.length} pieces`}</span></div>
            {catalog.looks.map((look, lookIndex) => {
              const items = look.products.map((id) => catalog.items.find((item) => item.id === id)!).filter(Boolean);
              const subtotal = items.reduce((sum, item) => sum + item.price, 0);
              const isSingle = items.length === 1;
              return <div className={`rw__look-panel${lookIndex === 0 ? ' is-in' : ''}`} data-rw-panel={lookIndex} hidden={lookIndex !== 0} key={look.name}><div className="rw__mhead"><span className="rw__mhead-title">{look.name}</span><span className="rw__label">{items.length === 1 ? '1 piece' : `${items.length} pieces`}</span></div><ul className="rw__items" role="list">{items.map((item, itemIndex) => <li className="rw__item" data-rw-card={itemIndex + 1} style={{ '--i': itemIndex + 1 } as CSSProperties} data-title={item.name} key={item.id}><a className="rw__media" href={item.url} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden="true"><img src={item.image} width="480" height="640" loading="lazy" decoding="async" alt=""/><span className="rw__num">{itemIndex + 1}</span></a><div className="rw__info"><span className="rw__type">{item.category}</span><a className="rw__name" href={item.url} target="_blank" rel="noopener noreferrer">{item.name}</a><span className="rw__price"><span>{money(item.price)}</span></span></div><button type="button" className="rw__add" data-rw-add aria-expanded="false" aria-label={`Add to bag: ${item.name}`} data-added-label={`Added to bag: ${item.name}`}>＋</button><div className="rw__picker" id={`rw-picker-${editionId}-${lookIndex}-${itemIndex}`} data-rw-picker hidden><div className="rw__picker-head"><img className="rw__picker-thumb" src={item.image} width="160" height="160" loading="lazy" decoding="async" alt=""/><div className="rw__picker-meta"><span className="rw__picker-title">{item.name}</span><span className="rw__picker-price">{money(item.price)}</span></div><button type="button" className="rw__picker-close" data-rw-pick-close aria-label="Close size picker">×</button></div><fieldset className="rw__opt"><legend className="rw__opt-name">Size</legend><div className="rw__pills">{item.sizes.map((size, sizeIndex) => <label className="rw__pill" key={size}><input type="radio" name={`rw-${editionId}-${lookIndex}-${itemIndex}`} value={size} data-rw-option="0" defaultChecked={sizeIndex === 0}/><span className="rw__pill-label">{size}</span></label>)}</div></fieldset><script type="application/json" data-rw-variants>{JSON.stringify(item.variants)}</script><button type="button" className="rw__confirm" data-rw-confirm><span data-rw-confirm-label data-add="Add to bag">Add to bag</span><span className="rw__sr"> — {item.name}</span></button></div></li>)}</ul><div className="rw__bundle has-rule"><p className="rw__msg" data-rw-msg role="status" aria-live="polite"/>{!isSingle && <><div className="rw__bundle-row"><div className="rw__bundle-copy"><span className="rw__bundle-title">Complete the look</span><span className="rw__bundle-note">Bundle all {items.length} and save 10%</span></div><div className="rw__bundle-price"><s>{money(subtotal)}</s><strong>{money(subtotal * 0.9)}</strong></div></div><button type="button" className="rw__cta" data-rw-all><span className="rw__cta-add">Add full look to bag</span><span className="rw__cta-m">Add full look — {money(subtotal * 0.9)}</span><span className="rw__cta-done">Open full look in Web Store ↗</span><span className="rw__cta-arrow">→</span><span className="rw__cta-spin">◌</span></button></>}{isSingle && <button type="button" className="rw__cta" data-rw-all><span className="rw__cta-add">Add piece to bag</span><span className="rw__cta-m">Add piece — {money(subtotal)}</span><span className="rw__cta-done">Open piece in Web Store ↗</span><span className="rw__cta-arrow">→</span><span className="rw__cta-spin">◌</span></button>}</div><template data-rw-pieces-text>{items.length === 1 ? '1 piece' : `${items.length} pieces`}</template></div>;
            })}
          </div></aside>
        </div></div>
        </runway-section></MemoizedRunwayWebSection>}
        <dialog id="bag-dialog" aria-labelledby="bag-dialog-title"><div className="bag-heading"><h2 id="bag-dialog-title">Your styling bag</h2><button id="close-bag" type="button" aria-label="Close styling bag">×</button></div><p className="bag-note">A local outfit shortlist. No payment or order is collected here.</p><div id="bag-items"/><p id="bag-total"/><a id="open-store-bag" href="https://snidel-store-web.vercel.app/shop" target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '100%', padding: '14px 20px', marginBottom: '10px', borderRadius: '9999px', background: '#1F1B1A', color: '#FAF7F2', fontSize: '11px', fontWeight: 600, letterSpacing: '0.18em', textTransform: 'uppercase', textDecoration: 'none' }}>Open bag in Web Store ↗</a><button id="export-bag" type="button">Download outfit shortlist</button></dialog>
        <div id="bag-status" role="status" aria-live="polite"/>
      </div>
    </section>
  );
}

export const RunwayShowcase = memo(RunwayShowcaseComponent);
