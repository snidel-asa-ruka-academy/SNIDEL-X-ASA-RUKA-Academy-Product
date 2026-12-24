export const ASSET_BASE = '/images-1/';
export const SHOP_HOST = 'nike-makknzjs.myshopify.com';
export const STORE_URL = (
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_STORE_URL) ||
  'https://snidel-store-web.vercel.app'
).replace(/\/+$/, '');

const LIVE_STORE_SLUGS = new Set([
  'napoleon-gobelin-duo',
  'holiday-cable-knit-cardigan',
  'ribbon-tweed-mini-dress',
  'satin-bias-pleated-skirt',
]);

const SIZES = ['XS', 'S', 'M', 'L'];

let catalogVersion = 0;

function makeItem(id, name, category, price, imgFile, baseVariantId) {
  return {
    id,
    name,
    category,
    type: 'From the lookbook',
    price,
    image: `${ASSET_BASE}products/${imgFile}`,
    sizes: SIZES,
    variants: SIZES.map((sz, idx) => ({
      id: baseVariantId + idx,
      a: true,
      o: [sz],
    })),
    url: LIVE_STORE_SLUGS.has(id)
      ? `${STORE_URL}/products/${id}`
      : `${STORE_URL}/shop`,
  };
}

export let NATIVE_CATALOG = {
  source: `https://${SHOP_HOST}/pages/runway`,
  looks: [
    {
      name: 'Rosewood Lace',
      description: 'Blush shaggy knitwear over floral lace satin.',
      image: `${ASSET_BASE}models/look-1-1080.webp`,
      products: [
        'blush-shaggy-cardigan-slip',
        'cream-crest-pullover',
        'ivory-plush-fur-coat',
      ],
    },
    {
      name: 'Ribbon Pinafore',
      description: 'Sheer ivory chiffon bow paired with a pleated pinafore.',
      image: `${ASSET_BASE}models/look-2-1080.webp`,
      products: [
        'ribbon-bow-pinafore',
        'velvet-bow-cardigan-set',
        'crystal-tweed-jumpsuit',
      ],
    },
    {
      name: 'Blush Teddy',
      description: 'Soft pink shearling coat layered over charcoal lace.',
      image: `${ASSET_BASE}models/look-3-1080.webp`,
      products: [
        'blush-teddy-lace-mini',
        'ivory-ribbed-flare-dress',
        'cropped-button-cardigan',
      ],
    },
    {
      name: 'Atelier Trench',
      description: 'Tailored taupe wool maxi trench cinched at the waist.',
      image: `${ASSET_BASE}models/look-4-1080.webp`,
      products: [
        'belted-wool-maxi-trench',
        'fur-collar-belted-puffer',
        'powder-blue-boucle-knit',
      ],
    },
    {
      name: 'Houndstooth Bow',
      description: 'Structured houndstooth cape coat with statement tie.',
      image: `${ASSET_BASE}models/look-5-1080.webp`,
      products: [
        'houndstooth-bow-cape-coat',
        'military-gold-button-jacket',
        'sequin-tweed-fur-cuff-jacket',
      ],
    },
    {
      name: 'Noir Polka Dot',
      description: 'Sheer scalloped polka-dot ruffles in evening black.',
      image: `${ASSET_BASE}models/look-6-1080.webp`,
      products: [
        'sheer-polka-dot-ruffle-dress',
        'tapestry-velvet-bow-dress',
        'floral-embroidered-tulle-gown',
      ],
    },
  ],
  items: [
    makeItem(
      'blush-shaggy-cardigan-slip',
      'Blush Shaggy Cardigan & Floral Slip',
      'Atelier S · Look 01',
      248.0,
      'blush-shaggy-cardigan-slip.webp',
      6100101
    ),
    makeItem(
      'cream-crest-pullover',
      'Cream Crest Knit Pullover',
      'Atelier S · Knitwear',
      158.0,
      'cream-crest-pullover.webp',
      6100201
    ),
    makeItem(
      'ivory-plush-fur-coat',
      'Ivory Plush Fur Coat',
      'Atelier S · Coats',
      288.0,
      'ivory-plush-fur-coat.webp',
      6100301
    ),
    makeItem(
      'ribbon-bow-pinafore',
      'Ribbon Bow Blouse & Pinafore',
      'Atelier S · Look 02',
      218.0,
      'ribbon-bow-pinafore.webp',
      6100401
    ),
    makeItem(
      'velvet-bow-cardigan-set',
      'Velvet-Bow Cardigan & Pleated Set',
      'Atelier S · Knitwear',
      228.0,
      'velvet-bow-cardigan-set.webp',
      6100501
    ),
    makeItem(
      'crystal-tweed-jumpsuit',
      'Crystal-Strap Tweed Jumpsuit',
      'Atelier S · Tweed',
      268.0,
      'crystal-tweed-jumpsuit.webp',
      6100601
    ),
    makeItem(
      'blush-teddy-lace-mini',
      'Blush Teddy Coat & Lace Mini',
      'Atelier S · Look 03',
      268.0,
      'blush-teddy-lace-mini.webp',
      6100701
    ),
    makeItem(
      'ivory-ribbed-flare-dress',
      'Ivory Ribbed Flare Knit Dress',
      'Atelier S · Dresses',
      188.0,
      'ivory-ribbed-flare-dress.webp',
      6100801
    ),
    makeItem(
      'cropped-button-cardigan',
      'Cropped Gold-Button Cardigan',
      'Atelier S · Knitwear',
      148.0,
      'cropped-button-cardigan.webp',
      6100901
    ),
    makeItem(
      'belted-wool-maxi-trench',
      'Belted Wool Maxi Trench Coat',
      'Atelier S · Look 04',
      328.0,
      'belted-wool-maxi-trench.webp',
      6101001
    ),
    makeItem(
      'fur-collar-belted-puffer',
      'Fur-Collar Belted Puffer Coat',
      'Atelier S · Coats',
      318.0,
      'fur-collar-belted-puffer.webp',
      6101101
    ),
    makeItem(
      'powder-blue-boucle-knit',
      'Powder Blue Bouclé Knit',
      'Atelier S · Knitwear',
      168.0,
      'powder-blue-boucle-knit.webp',
      6101201
    ),
    makeItem(
      'houndstooth-bow-cape-coat',
      'Houndstooth Bow Cape Coat',
      'Atelier S · Look 05',
      258.0,
      'houndstooth-bow-cape-coat.webp',
      6101301
    ),
    makeItem(
      'military-gold-button-jacket',
      'Military Gold-Button Jacket Set',
      'Atelier S · Coats',
      248.0,
      'military-gold-button-jacket.webp',
      6101401
    ),
    makeItem(
      'sequin-tweed-fur-cuff-jacket',
      'Sequin Tweed Fur-Cuff Jacket',
      'Atelier S · Coats',
      298.0,
      'sequin-tweed-fur-cuff-jacket.webp',
      6101501
    ),
    makeItem(
      'sheer-polka-dot-ruffle-dress',
      'Sheer Polka-Dot Ruffle Dress',
      'Atelier S · Look 06',
      238.0,
      'sheer-polka-dot-ruffle-dress.webp',
      6101601
    ),
    makeItem(
      'tapestry-velvet-bow-dress',
      'Tapestry Velvet-Bow Mini Dress',
      'Atelier S · Dresses',
      218.0,
      'tapestry-velvet-bow-dress.webp',
      6101701
    ),
    makeItem(
      'floral-embroidered-tulle-gown',
      'Floral Embroidered Tulle Gown',
      'Atelier S · Evening',
      348.0,
      'floral-embroidered-tulle-gown.webp',
      6101801
    ),
  ],
};

/**
 * Replace the active catalog with data supplied by the host app (React).
 * Keeps the `{ source, looks, items }` contract intact and stays a no-op
 * when the payload is missing or malformed.
 */
export function updateCatalog(nextCatalog) {
  if (!nextCatalog || typeof nextCatalog !== 'object') return NATIVE_CATALOG;
  if (!Array.isArray(nextCatalog.items) || nextCatalog.items.length === 0) {
    return NATIVE_CATALOG;
  }

  const next = {
    source: typeof nextCatalog.source === 'string' ? nextCatalog.source : '',
    looks: Array.isArray(nextCatalog.looks) ? nextCatalog.looks : [],
    items: nextCatalog.items,
  };

  try {
    validateCatalog(next);
  } catch {
    return NATIVE_CATALOG;
  }

  NATIVE_CATALOG = next;
  catalogVersion += 1;
  return NATIVE_CATALOG;
}

export function getCatalog() {
  return NATIVE_CATALOG;
}

export function getCatalogVersion() {
  return catalogVersion;
}

export function validateCatalog(data) {
  if (!data || !Array.isArray(data.items) || data.items.length === 0) {
    throw new Error('The product list is unavailable.');
  }
  for (const item of data.items) {
    if (
      !item ||
      typeof item.id !== 'string' ||
      !item.id ||
      typeof item.name !== 'string' ||
      !item.name ||
      typeof item.price !== 'number' ||
      !Number.isFinite(item.price) ||
      item.price < 0 ||
      !Array.isArray(item.variants)
    ) {
      throw new Error('The product list is unavailable.');
    }
    for (const v of item.variants) {
      if (
        !v ||
        !Number.isSafeInteger(v.id) ||
        typeof v.a !== 'boolean' ||
        !Array.isArray(v.o) ||
        !v.o.every((opt) => typeof opt === 'string')
      ) {
        throw new Error('The product list is unavailable.');
      }
    }
  }
  return data;
}

export function buildVariantMap(catalog) {
  const map = new Map();
  for (const item of catalog.items) {
    for (const variant of item.variants) {
      map.set(variant.id, { item, variant });
    }
  }
  return map;
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function getStoreHost() {
  try {
    return new URL(STORE_URL).hostname;
  } catch {
    return null;
  }
}

/**
 * Allows:
 *  - the Shopify shop host,
 *  - any host configured through VITE_STORE_URL,
 *  - localhost / loopback hosts,
 *  - and any other host when the link uses HTTPS.
 * Plain-HTTP links to unknown hosts are rejected.
 */
export function validateShopUrl(urlString) {
  if (typeof urlString !== 'string' || !urlString.trim()) {
    throw new Error('Invalid product link.');
  }

  const raw = urlString.trim();
  let parsed;
  try {
    parsed = new URL(raw, STORE_URL);
  } catch {
    throw new Error('Invalid product link.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Unexpected product link protocol.');
  }

  const host = parsed.hostname;
  const storeHost = getStoreHost();
  const known =
    host === SHOP_HOST ||
    (storeHost && host === storeHost) ||
    LOCAL_HOSTS.has(host) ||
    LOCAL_HOSTS.has(host.replace(/^\[|\]$/g, ''));

  if (!known && parsed.protocol !== 'https:') {
    throw new Error('Unexpected product link host.');
  }

  return parsed.href;
}
