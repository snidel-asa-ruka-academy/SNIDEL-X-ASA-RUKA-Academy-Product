import {
  getCatalog,
  getCatalogVersion,
  buildVariantMap,
  validateCatalog,
  validateShopUrl,
} from './catalog.js';

export const STORAGE_KEY = 'runway-styling-bag-v3';
export const MAX_QTY = 20;
export const MAX_ENTRIES = 50;

const moneyFmt = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatMoneyVND(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return moneyFmt.format(0);
  return moneyFmt.format(value);
}

/** @deprecated Kept for backwards-compatible imports; prices are now VND. */
export function formatMoneyUSD(amount) {
  return formatMoneyVND(amount);
}

export function sanitizeBagEntries(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const entry of raw) {
    if (out.length >= MAX_ENTRIES) break;
    if (!entry || typeof entry !== 'object') continue;
    const id = Number(entry.id);
    const quantity = Number(entry.quantity);
    if (
      Number.isSafeInteger(id) &&
      Number.isSafeInteger(quantity) &&
      quantity >= 1 &&
      quantity <= MAX_QTY
    ) {
      out.push({ id, quantity });
    }
  }
  return out;
}

export function mergeBagItems(entries, itemsToAdd, variantMap) {
  if (!Array.isArray(itemsToAdd) || itemsToAdd.length === 0) {
    throw new Error('Please choose an available size.');
  }
  for (const req of itemsToAdd) {
    const id = Number(req && req.id);
    const hit = Number.isSafeInteger(id) ? variantMap.get(id) : null;
    if (!hit || !hit.variant.a) {
      throw new Error('Please choose an available size.');
    }
  }

  const next = entries.map((e) => ({ id: e.id, quantity: e.quantity }));
  for (const req of itemsToAdd) {
    const id = Number(req.id);
    const qty = Math.max(1, Math.min(MAX_QTY, Number(req.quantity) || 1));
    const existing = next.find((e) => e.id === id);
    if (existing) {
      existing.quantity = Math.min(MAX_QTY, existing.quantity + qty);
    } else if (next.length < MAX_ENTRIES) {
      next.push({ id, quantity: qty });
    }
  }
  return next;
}

export function computeBagCount(entries) {
  return entries.reduce((sum, e) => sum + e.quantity, 0);
}

export function buildShortlistText(entries, variantMap) {
  const parts = [
    'RUNWAY — STYLING SHORTLIST',
    'Reference prices; no order or payment has been placed.',
    '',
  ];
  for (const entry of entries) {
    const hit = variantMap.get(entry.id);
    if (!hit) continue;
    const size = hit.variant.o.join(' / ');
    const url = validateShopUrl(hit.item.url);
    parts.push(`${hit.item.name} · Size ${size} · Quantity ${entry.quantity}\n${url}`);
  }
  return parts.join('\n\n');
}

const STORE_IMPORT_BASE_URL = 'https://snidel-store-web.vercel.app/shop';

function extractSlugFromUrl(url) {
  try {
    const u = new URL(url);
    const match = u.pathname.match(/\/products\/([a-z0-9-]+)\/?$/i);
    return match ? match[1].toLowerCase() : null;
  } catch {
    return null;
  }
}

export function buildStoreImportUrlFromEntries(list, variantMap) {
  const parts = [];
  for (const entry of list) {
    if (parts.length >= 12) break;
    const hit = variantMap.get(Number(entry.id));
    if (!hit) continue;
    const slug = extractSlugFromUrl(validateShopUrl(hit.item.url));
    if (!slug) continue;
    const size = String(hit.variant.o?.[0] ?? '').trim().toUpperCase();
    const qty = Math.max(1, Math.min(20, Number(entry.quantity) || 1));
    parts.push(size ? (qty > 1 ? `${slug}:${size}:${qty}` : `${slug}:${size}`) : slug);
  }
  if (parts.length === 0) return STORE_IMPORT_BASE_URL;
  return `${STORE_IMPORT_BASE_URL}?importBag=${encodeURIComponent(parts.join(','))}`;
}

export function createStylingBag({
  catalogData = null,
  storage = typeof window !== 'undefined' ? window.localStorage : null,
  documentRef = typeof document !== 'undefined' ? document : null,
} = {}) {
  let catalog = null;
  let variantMap = null;
  let catalogVersion = -1;
  let entries = [];
  let toastTimer = null;
  let listeners = [];

  function ensureCatalog() {
    // Always re-read the live catalog so `updateCatalog()` from the host app
    // is picked up instead of a stale copy captured at construction time.
    const live = catalogData || getCatalog();
    const version = catalogData ? 0 : getCatalogVersion();
    if (catalog && variantMap && catalogVersion === version) return;
    let loaded;
    try {
      loaded = live;
      if (!loaded) throw new Error('missing');
    } catch {
      throw new Error('The product list could not load.');
    }
    catalog = validateCatalog(loaded);
    variantMap = buildVariantMap(catalog);
    catalogVersion = version;
  }

  function load() {
    if (!storage) return [];
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return [];
      return sanitizeBagEntries(JSON.parse(raw));
    } catch {
      return [];
    }
  }

  function save() {
    if (!storage) return;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Ignore quota/privacy storage errors
    }
  }

  function showToast(message) {
    if (!documentRef) return;
    const statusEl = documentRef.getElementById('bag-status');
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.classList.add('is-on');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      statusEl.classList.remove('is-on');
      toastTimer = null;
    }, 2500);
  }

  function updateCounters() {
    if (!documentRef) return;
    const totalCount = computeBagCount(entries);
    documentRef.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = String(totalCount);
    });
  }

  function renderDialog() {
    if (!documentRef) return;
    ensureCatalog();
    const listEl = documentRef.getElementById('bag-items');
    const totalEl = documentRef.getElementById('bag-total');
    const exportBtn = documentRef.getElementById('export-bag');
    const storeBagLink = documentRef.getElementById('open-store-bag');
    if (!listEl || !totalEl || !exportBtn) return;

    listEl.innerHTML = '';

    const validRows = entries
      .map((entry, idx) => ({ entry, idx, hit: variantMap.get(entry.id) }))
      .filter((row) => Boolean(row.hit));

    if (validRows.length === 0) {
      const empty = documentRef.createElement('p');
      empty.className = 'bag-note';
      empty.textContent =
        'Your styling bag is empty. Choose a size beside a piece to save it.';
      listEl.appendChild(empty);
      totalEl.textContent = '';
      exportBtn.disabled = true;
      if (storeBagLink) {
        storeBagLink.setAttribute('href', STORE_IMPORT_BASE_URL);
        storeBagLink.setAttribute('aria-disabled', 'true');
      }
      return;
    }

    let subtotal = 0;

    for (const { entry, hit } of validRows) {
      const { item, variant } = hit;
      const safeUrl = validateShopUrl(item.url);
      subtotal += item.price * entry.quantity;

      const row = documentRef.createElement('div');
      row.className = 'bag-row';

      const img = documentRef.createElement('img');
      img.src = item.image;
      img.alt = item.name;
      img.width = 60;
      img.height = 80;
      img.loading = 'lazy';
      img.decoding = 'async';

      const details = documentRef.createElement('div');
      const title = documentRef.createElement('h3');
      title.textContent = item.name;

      const meta = documentRef.createElement('p');
      const sizeText = variant.o.join(' / ');
      meta.textContent = `Size ${sizeText} · Quantity ${entry.quantity} · ${formatMoneyVND(item.price)}`;

      const link = documentRef.createElement('a');
      link.href = safeUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'View original piece ↗';

      details.append(title, meta, link);

      const removeBtn = documentRef.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'bag-remove';
      removeBtn.setAttribute('aria-label', `Remove ${item.name}`);
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => {
        entries = entries.filter((e) => e.id !== entry.id);
        save();
        updateCounters();
        renderDialog();
      });

      row.append(img, details, removeBtn);
      listEl.appendChild(row);
    }

    totalEl.textContent = `Reference subtotal ${formatMoneyVND(subtotal)}`;
    exportBtn.disabled = false;
    if (storeBagLink) {
      storeBagLink.setAttribute('href', buildStoreImportUrlFromEntries(entries, variantMap));
      storeBagLink.removeAttribute('aria-disabled');
    }
  }

  async function add(itemsToAdd) {
    ensureCatalog();
    entries = mergeBagItems(entries, itemsToAdd, variantMap);
    save();
    updateCounters();
    renderDialog();
    showToast(
      itemsToAdd.length === 1
        ? 'Piece saved to your styling bag'
        : 'Look saved to your styling bag'
    );
    return entries;
  }

  function exportShortlist() {
    if (!documentRef || entries.length === 0) return;
    ensureCatalog();
    const text = buildShortlistText(entries, variantMap);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = documentRef.createElement('a');
    a.href = url;
    a.download = 'runway-outfit-shortlist.txt';
    documentRef.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function init() {
    entries = load();
    updateCounters();
    if (!documentRef) return;

    const dialog = documentRef.getElementById('bag-dialog');
    const openBtn = documentRef.getElementById('open-bag');
    const closeBtn = documentRef.getElementById('close-bag');
    const exportBtn = documentRef.getElementById('export-bag');

    const listen = (target, type, handler) => {
      if (!target) return;
      target.addEventListener(type, handler);
      listeners.push({ target, type, handler });
    };

    if (openBtn && dialog) {
      listen(openBtn, 'click', () => {
        try {
          renderDialog();
          if (!dialog.open) dialog.showModal();
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'The product list is unavailable.');
        }
      });
    }

    if (closeBtn && dialog) {
      listen(closeBtn, 'click', () => {
        if (dialog.open) dialog.close();
      });
    }

    if (dialog) {
      listen(dialog, 'click', (ev) => {
        const rect = dialog.getBoundingClientRect();
        const outside =
          ev.clientX < rect.left ||
          ev.clientX > rect.right ||
          ev.clientY < rect.top ||
          ev.clientY > rect.bottom;
        if (outside && dialog.open) {
          dialog.close();
        }
      });
    }

    if (exportBtn) {
      listen(exportBtn, 'click', () => {
        exportShortlist();
      });
    }
  }

  /** Detaches every listener and clears pending timers (React unmount safety). */
  function destroy() {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    for (const { target, type, handler } of listeners) {
      try {
        target.removeEventListener(type, handler);
      } catch {
        // Ignore removal errors on detached nodes
      }
    }
    listeners = [];
  }

  return {
    init,
    destroy,
    add,
    renderDialog,
    updateCounters,
    buildStoreImportUrl: (variantIds) => {
      ensureCatalog();
      const list = (variantIds || []).map((id) => ({ id: Number(id), quantity: 1 }));
      return buildStoreImportUrlFromEntries(list, variantMap);
    },
    getEntries: () => entries.slice(),
  };
}
