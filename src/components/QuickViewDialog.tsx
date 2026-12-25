import { useEffect, useRef } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import type { CapsuleLook } from '@/data/capsule';
import { EditorialMediaFrame } from './EditorialMediaFrame';

const STORE_SHOP_URL = 'https://snidel-store-web.vercel.app/shop';

const EDIT_LABEL_PARAM: Record<CapsuleLook['editLabel'], string> = {
  'ASA EDIT': 'ASA_EDIT',
  'RUKA EDIT': 'RUKA_EDIT',
  'DUO EDIT': 'DUO_EDIT',
};

function buildLookStoreUrl(look: CapsuleLook): string {
  const params = new URLSearchParams();
  if (look.officialUrl.includes('/1201/')) {
    params.set('editionCode', '1201');
  } else if (look.officialUrl.includes('/1023/')) {
    params.set('editionCode', '1023');
  }
  params.set('editLabel', EDIT_LABEL_PARAM[look.editLabel]);
  return `${STORE_SHOP_URL}?${params.toString()}`;
}

interface QuickViewDialogProps {
  look: CapsuleLook | null;
  onClose: () => void;
}

export function QuickViewDialog({ look, onClose }: QuickViewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (look) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [look]);

  // Safari fallback for <dialog closedby="any">
  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog || e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      rect.top <= e.clientY &&
      e.clientY <= rect.top + rect.height &&
      rect.left <= e.clientX &&
      e.clientX <= rect.left + rect.width;
    if (!inside) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-label={look ? `${look.titleLine1} ${look.titleLine2} Look Detail` : 'Look Detail'}
      onClose={onClose}
      onClick={handleBackdropClick}
      className="editorial-dialog snidel-card-shadow m-auto w-[min(92vw,920px)] border border-[#D4C9BC] bg-[#FAF7F2] p-0 text-[#1F1B1A]"
    >
      {look && (
        <div className="grid grid-cols-1 md:grid-cols-[1.05fr_1fr]">
          <div className="min-h-[300px] border-b border-[#E5DDD3] md:min-h-[480px] md:border-r md:border-b-0">
            <EditorialMediaFrame look={look} variant="modal" />
          </div>

          <div className="flex flex-col justify-between bg-white p-6 sm:p-8">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span
                    className="inline-block rounded-full px-3 py-0.5 text-[10px] font-semibold tracking-[0.2em] text-[#1F1B1A] uppercase"
                    style={{ backgroundColor: look.accentHex }}
                  >
                    {look.editLabel} · LOOK {look.index} · {look.seasonTag}
                  </span>
                  <h3 className="mt-3 font-display text-4xl font-normal leading-[0.92] text-[#1F1B1A] sm:text-5xl">
                    {look.titleLine1} <span className="italic">{look.titleLine2}</span>
                  </h3>
                </div>

                <button
                  type="button"
                  aria-label="Close look detail"
                  onClick={onClose}
                  className="cursor-pointer rounded-full border border-[#D4C9BC] p-2 text-[#1F1B1A] transition-colors hover:border-[#1F1B1A] hover:bg-[#1F1B1A] hover:text-[#FAF7F2]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#4A4340]">{look.description}</p>
              <p
                className="mt-3 border-l-2 pl-3 text-xs leading-relaxed text-[#7A6658]"
                style={{ borderColor: look.accentInkHex }}
              >
                {look.stylingNote}
              </p>

              {/* Editorial Material & Silhouette Specs */}
              <dl className="mt-6 space-y-2.5 border-t border-[#EDE6DC] pt-4 text-xs">
                {look.specs.map((spec) => (
                  <div key={spec.label} className="flex items-baseline justify-between gap-4">
                    <dt className="shrink-0 text-[10px] font-semibold tracking-[0.2em] text-[#7A6658] uppercase">
                      {spec.label}
                    </dt>
                    <dd className="text-right font-medium text-[#1F1B1A]">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="mt-8 flex flex-col gap-3">
              <a
                href={buildLookStoreUrl(look)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1F1B1A] px-6 py-4 text-xs font-semibold tracking-[0.2em] text-[#FAF7F2] uppercase transition-colors hover:bg-[#7A6658]"
              >
                <span>Shop on Web Store</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <p className="text-center text-[10px] tracking-[0.16em] text-[#7A6658] uppercase">
                Opens SNIDEL × ASA &amp; RUKA Web Storefront · Academic Portfolio Demo
              </p>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
