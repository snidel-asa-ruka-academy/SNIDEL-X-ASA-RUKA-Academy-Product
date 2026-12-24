/// <reference types="vite/client" />

import { SNIDEL_LINKS, type EditionId } from './capsule';

/**
 * SNIDEL Runway catalog — data layer for the interactive runway carousel.
 *
 * The shape mirrors `src/runway/catalog.js` exactly so the payload can be
 * handed straight to `runway-section.setCatalog()`:
 *
 *   { source, looks, items }
 *
 * `looks[].products` holds the item ids in pin order (1 → 3) and `items[]` is
 * the flat product list consumed by `validateCatalog()` / `buildVariantMap()`.
 * `pins` is additive metadata for the host app: it carries the percentage
 * coordinates used to place `[data-rw-pin="1"] .. [data-rw-pin="3"]` on the
 * model artwork.
 */

const ASSET_BASE = '/images-1/';

const STORE_URL: string = (
  (import.meta.env.VITE_STORE_URL as string | undefined) ||
  'https://snidel-store-web.vercel.app'
).replace(/\/+$/, '');

const LIVE_STORE_SLUGS = new Set([
  'napoleon-gobelin-duo',
  'holiday-cable-knit-cardigan',
  'ribbon-tweed-mini-dress',
  'satin-bias-pleated-skirt',
]);

const SIZES = ['XS', 'S', 'M', 'L'] as const;

/** Base for variant ids — one namespace per edition so ids never collide. */
const EDITION_VARIANT_BASE: Record<EditionId, number> = {
  '1023': 64_000_000,
  '1201': 65_000_000,
};

export interface RunwayVariant {
  /** Unique integer id, also the key used by the styling bag. */
  id: number;
  /** Availability flag — `false` renders the size as sold out. */
  a: boolean;
  /** Selected options, e.g. `['M']`. */
  o: string[];
}

export interface RunwayItem {
  id: string;
  name: string;
  category: string;
  type: string;
  /** Reference price in VND. */
  price: number;
  image: string;
  sizes: string[];
  variants: RunwayVariant[];
  url: string;
}

export interface RunwayPin {
  /** Pin number rendered as `data-rw-pin="1" .. "3"`. */
  pin: number;
  /** Item revealed when the pin is engaged. */
  itemId: string;
  /** Accessible label for the pin button. */
  label: string;
  /** Horizontal position in percent of the model frame. */
  x: number;
  /** Vertical position in percent of the model frame. */
  y: number;
}

export interface RunwayLook {
  name: string;
  description: string;
  image: string;
  pins: RunwayPin[];
  /** Item ids in pin order. */
  products: string[];
}

export interface RunwayCatalog {
  source: string;
  looks: RunwayLook[];
  items: RunwayItem[];
}

interface ItemSpec {
  id: string;
  name: string;
  category: string;
  price: number;
  /** Full public path starting with `/images-1/` or `/images/`. */
  image: string;
  /** Sizes that are sold out for this item. */
  soldOut?: readonly string[];
}

interface LookSpec {
  name: string;
  description: string;
  /** 1 → `/images-1/models/look-1-1080.webp`. */
  modelIndex: number;
  items: readonly ItemSpec[];
}

/**
 * Pin anchors tuned per model frame (percent of the artwork box).
 * Keyed by the model index so both editions can share the same six frames.
 * Each look now uses only pin 1, positioned at the main garment.
 */
const PIN_COORDS: Record<number, readonly { x: number; y: number }[]> = {
  1: [{ x: 50, y: 42 }, { x: 50, y: 86 }],
  2: [{ x: 52, y: 34 }, { x: 42, y: 63 }, { x: 44, y: 82 }],
  3: [{ x: 48, y: 38 }, { x: 70, y: 60 }, { x: 48, y: 80 }],
  4: [{ x: 48, y: 42 }, { x: 50, y: 86 }],
  5: [{ x: 54, y: 30 }, { x: 50, y: 52 }, { x: 32, y: 48 }, { x: 44, y: 80 }],
  6: [{ x: 50, y: 42 }, { x: 52, y: 90 }],
};

const MY_SELECT_LOOKS: readonly LookSpec[] = [
  {
    name: 'Rosewood Lace',
    description:
      'A shaggy blush cardigan layered over a floral lace slip dress, capturing soft femininity with vintage charm.',
    modelIndex: 1,
    items: [
      {
        id: 'blush-shaggy-cardigan-slip',
        name: 'Blush Shaggy Cardigan & Floral Lace Slip',
        category: 'SNIDEL · My Select · Look 01',
        price: 2_890_000,
        image: '/images-1/products/blush-shaggy-cardigan-slip.webp',
      },
      {
        id: 'square-toe-long-boots-beige',
        name: 'Square-Toe Long Boots (Beige)',
        category: 'SNIDEL · My Select · Look 01',
        price: 3_890_000,
        image: '/images/snidel-1201/product-only/SWGS265617_c_056_L.jpg',
      },
    ],
  },
  {
    name: 'Ribbon Pinafore',
    description:
      'A sheer ivory ribbon bow blouse paired with a pleated noir pinafore, finished with timeless SNIDEL elegance.',
    modelIndex: 2,
    items: [
      {
        id: 'ribbon-bow-pinafore',
        name: 'Ribbon Bow Blouse & Pleated Pinafore',
        category: 'SNIDEL · My Select · Look 02',
        price: 2_490_000,
        image: '/images-1/products/ribbon-bow-pinafore.webp',
      },
      {
        id: 'quilted-vanity-bag-floral',
        name: 'Quilted Vanity Bag (Noir Floral)',
        category: 'SNIDEL · My Select · Look 02',
        price: 2_450_000,
        image: '/images/snidel-1201/product-only/SWGB265630_c_930_L.jpg',
      },
      {
        id: 'square-toe-long-boots-black',
        name: 'Square-Toe Long Boots (Black)',
        category: 'SNIDEL · My Select · Look 02',
        price: 3_890_000,
        image: '/images/snidel-1201/product-only/SWGS265617_c_009_L.jpg',
      },
    ],
  },
  {
    name: 'Blush Teddy',
    description:
      'A plush blush teddy coat layered over a charcoal lace-trim mini, turning soft texture into sharp silhouette.',
    modelIndex: 3,
    items: [
      {
        id: 'blush-teddy-lace-mini',
        name: 'Blush Teddy Coat & Lace Mini',
        category: 'SNIDEL · My Select · Look 03',
        price: 3_090_000,
        image: '/images-1/products/blush-teddy-lace-mini.webp',
      },
      {
        id: 'long-shoulder-bag-mocha',
        name: 'Long Shoulder Bag (Mocha)',
        category: 'SNIDEL · My Select · Look 03',
        price: 2_290_000,
        image: '/images/snidel-1201/product-only/SWGB265625_c_058_L.jpg',
      },
      {
        id: 'square-toe-long-boots-black',
        name: 'Square-Toe Long Boots (Black)',
        category: 'SNIDEL · My Select · Look 03',
        price: 3_890_000,
        image: '/images/snidel-1201/product-only/SWGS265617_c_009_L.jpg',
      },
    ],
  },
  {
    name: 'Atelier Trench',
    description:
      'A tailored taupe wool maxi trench cinched at the waist, embodying effortless sophistication and atelier craftsmanship.',
    modelIndex: 4,
    items: [
      {
        id: 'belted-wool-maxi-trench',
        name: 'Belted Wool Maxi Trench Coat',
        category: 'SNIDEL · My Select · Look 04',
        price: 4_290_000,
        image: '/images-1/products/belted-wool-maxi-trench.webp',
        soldOut: ['L'],
      },
      {
        id: 'square-toe-long-boots-beige',
        name: 'Square-Toe Long Boots (Beige)',
        category: 'SNIDEL · My Select · Look 04',
        price: 3_890_000,
        image: '/images/snidel-1201/product-only/SWGS265617_c_056_L.jpg',
      },
    ],
  },
];

const HOLIDAY_LOOKS: readonly LookSpec[] = [
  {
    name: 'Houndstooth Bow',
    description:
      'A structured houndstooth bow cape coat, blending heritage tailoring with modern feminine detail.',
    modelIndex: 5,
    items: [
      {
        id: 'houndstooth-bow-cape-coat',
        name: 'Houndstooth Bow Cape Coat',
        category: 'SNIDEL · Holiday 1201 · Look 01',
        price: 3_190_000,
        image: '/images-1/products/houndstooth-bow-cape-coat.webp',
      },
      {
        id: 'tulle-flare-mini-skort-black',
        name: 'Tulle Flare Mini Skort (Black)',
        category: 'SNIDEL · Holiday 1201 · Look 01',
        price: 2_450_000,
        image: '/images/snidel-1201/product-only/SWFP265149_c_009_L.jpg',
      },
      {
        id: 'quilted-vanity-bag-black',
        name: 'Quilted Vanity Bag (Black)',
        category: 'SNIDEL · Holiday 1201 · Look 01',
        price: 2_450_000,
        image: '/images/snidel-1201/product-only/SWGB265630_c_009_L.jpg',
      },
      {
        id: 'square-toe-long-boots-black',
        name: 'Square-Toe Long Boots (Black)',
        category: 'SNIDEL · Holiday 1201 · Look 01',
        price: 3_890_000,
        image: '/images/snidel-1201/product-only/SWGS265617_c_009_L.jpg',
      },
    ],
  },
  {
    name: 'Noir Polka Dot',
    description:
      'A sheer polka-dot ruffle dress, capturing evening elegance with delicate texture and timeless noir sophistication.',
    modelIndex: 6,
    items: [
      {
        id: 'sheer-polka-dot-ruffle-dress',
        name: 'Sheer Polka-Dot Ruffle Dress',
        category: 'SNIDEL · Holiday 1201 · Look 02',
        price: 2_890_000,
        image: '/images-1/products/sheer-polka-dot-ruffle-dress.webp',
      },
      {
        id: 'bow-chunky-heel-pumps-black',
        name: 'Bow Chunky-Heel Pumps (Black)',
        category: 'SNIDEL · Holiday 1201 · Look 02',
        price: 2_990_000,
        image: '/images/snidel-1201/product-only/SWGS265619_c_009_L.jpg',
      },
    ],
  },
  {
    name: 'Rosewood Lace',
    description:
      'A shaggy blush cardigan layered over a floral lace slip dress, capturing soft femininity with vintage charm.',
    modelIndex: 1,
    items: [
      {
        id: 'blush-shaggy-cardigan-slip',
        name: 'Blush Shaggy Cardigan & Floral Lace Slip',
        category: 'SNIDEL · Holiday 1201 · Look 03',
        price: 2_890_000,
        image: '/images-1/products/blush-shaggy-cardigan-slip.webp',
      },
      {
        id: 'square-toe-long-boots-beige',
        name: 'Square-Toe Long Boots (Beige)',
        category: 'SNIDEL · Holiday 1201 · Look 03',
        price: 3_890_000,
        image: '/images/snidel-1201/product-only/SWGS265617_c_056_L.jpg',
      },
    ],
  },
  {
    name: 'Ribbon Pinafore',
    description:
      'A sheer ivory ribbon bow blouse paired with a pleated noir pinafore, finished with timeless SNIDEL elegance.',
    modelIndex: 2,
    items: [
      {
        id: 'ribbon-bow-pinafore',
        name: 'Ribbon Bow Blouse & Pleated Pinafore',
        category: 'SNIDEL · Holiday 1201 · Look 04',
        price: 2_490_000,
        image: '/images-1/products/ribbon-bow-pinafore.webp',
      },
      {
        id: 'quilted-vanity-bag-floral',
        name: 'Quilted Vanity Bag (Noir Floral)',
        category: 'SNIDEL · Holiday 1201 · Look 04',
        price: 2_450_000,
        image: '/images/snidel-1201/product-only/SWGB265630_c_930_L.jpg',
      },
      {
        id: 'square-toe-long-boots-black',
        name: 'Square-Toe Long Boots (Black)',
        category: 'SNIDEL · Holiday 1201 · Look 04',
        price: 3_890_000,
        image: '/images/snidel-1201/product-only/SWGS265617_c_009_L.jpg',
      },
    ],
  },
  {
    name: 'Blush Teddy',
    description:
      'A plush blush teddy coat layered over a charcoal lace-trim mini, turning soft texture into sharp silhouette.',
    modelIndex: 3,
    items: [
      {
        id: 'blush-teddy-lace-mini',
        name: 'Blush Teddy Coat & Lace Mini',
        category: 'SNIDEL · Holiday 1201 · Look 05',
        price: 3_090_000,
        image: '/images-1/products/blush-teddy-lace-mini.webp',
      },
      {
        id: 'long-shoulder-bag-mocha',
        name: 'Long Shoulder Bag (Mocha)',
        category: 'SNIDEL · Holiday 1201 · Look 05',
        price: 2_290_000,
        image: '/images/snidel-1201/product-only/SWGB265625_c_058_L.jpg',
      },
      {
        id: 'square-toe-long-boots-black',
        name: 'Square-Toe Long Boots (Black)',
        category: 'SNIDEL · Holiday 1201 · Look 05',
        price: 3_890_000,
        image: '/images/snidel-1201/product-only/SWGS265617_c_009_L.jpg',
      },
    ],
  },
  {
    name: 'Atelier Trench',
    description:
      'A tailored taupe wool maxi trench cinched at the waist, embodying effortless sophistication and atelier craftsmanship.',
    modelIndex: 4,
    items: [
      {
        id: 'belted-wool-maxi-trench',
        name: 'Belted Wool Maxi Trench Coat',
        category: 'SNIDEL · Holiday 1201 · Look 06',
        price: 4_290_000,
        image: '/images-1/products/belted-wool-maxi-trench.webp',
        soldOut: ['L'],
      },
      {
        id: 'square-toe-long-boots-beige',
        name: 'Square-Toe Long Boots (Beige)',
        category: 'SNIDEL · Holiday 1201 · Look 06',
        price: 3_890_000,
        image: '/images/snidel-1201/product-only/SWGS265617_c_056_L.jpg',
      },
    ],
  },
];

const EDITION_LOOKS: Record<EditionId, readonly LookSpec[]> = {
  '1023': MY_SELECT_LOOKS,
  '1201': HOLIDAY_LOOKS,
};

const EDITION_SOURCE: Record<EditionId, string> = {
  '1023': SNIDEL_LINKS.mySelectFeature,
  '1201': SNIDEL_LINKS.holidayEdition1201,
};

function buildVariants(baseId: number, soldOut: readonly string[] = []): RunwayVariant[] {
  return SIZES.map((size, index) => ({
    id: baseId + index,
    a: !soldOut.includes(size),
    o: [size],
  }));
}

/**
 * Builds the runway catalog for a SNIDEL edition.
 *
 * The returned payload is a drop-in replacement for the native catalog in
 * `src/runway/catalog.js` and satisfies `validateCatalog()`.
 */
export function buildRunwayCatalog(editionId: EditionId): RunwayCatalog {
  const lookSpecs = EDITION_LOOKS[editionId];
  const variantBase = EDITION_VARIANT_BASE[editionId];

  const items: RunwayItem[] = [];
  const looks: RunwayLook[] = [];

  const itemsById = new Map<string, RunwayItem>();

  lookSpecs.forEach((lookSpec, lookIndex) => {
    const coords = PIN_COORDS[lookSpec.modelIndex] ?? [];

    const lookItems: RunwayItem[] = lookSpec.items.map((itemSpec, itemIndex) => {
      const existingItem = itemsById.get(itemSpec.id);
      if (existingItem) return existingItem;
      const item: RunwayItem = {
        id: itemSpec.id,
        name: itemSpec.name,
        category: itemSpec.category,
        type: 'From the lookbook',
        price: itemSpec.price,
        image: itemSpec.image,
        sizes: [...SIZES],
        variants: buildVariants(
          variantBase + lookIndex * 1000 + itemIndex * 100,
          itemSpec.soldOut,
        ),
        url: LIVE_STORE_SLUGS.has(itemSpec.id)
          ? `${STORE_URL}/products/${itemSpec.id}`
          : `${STORE_URL}/shop`,
      };
      items.push(item);
      itemsById.set(itemSpec.id, item);
      return item;
    });

    const pins: RunwayPin[] = lookSpec.items.map((itemSpec, itemIndex) => {
      const anchor = coords[itemIndex] ?? { x: 50, y: 50 };
      return {
        pin: itemIndex + 1,
        itemId: itemSpec.id,
        label: itemSpec.name,
        x: anchor.x,
        y: anchor.y,
      };
    });

    looks.push({
      name: lookSpec.name,
      description: lookSpec.description,
      image: `${ASSET_BASE}models/look-${lookSpec.modelIndex}-1080.webp`,
      pins,
      products: lookItems.map((item) => item.id),
    });
  });

  return {
    source: EDITION_SOURCE[editionId],
    looks,
    items,
  };
}
