import type { CartItem, Customer, Project } from '../types/pos';

/**
 * Items in the sale travel in share links (?items=...) so a colleague opens the same
 * summary. Only the fields that drive the summary are carried: name, sku, price,
 * quantity, unit, discount. POSContext mirrors its live lines here (the Settings modal
 * and prototype bar sit outside the POS provider) and seeds its start state from the URL.
 */
const PARAM = 'items';

let live: CartItem[] = [];
export const setLiveSharedItems = (items: CartItem[]) => { live = items; };
export const getLiveSharedItems = () => live;

const toBase64Url = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromBase64Url = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
};

export function encodeItems(items: CartItem[]): string {
  const rows = items
    .filter(i => i.state !== 'deleted')
    .map(i => [i.name, i.sku, i.price, i.quantity, i.unit, i.discount || 0]);
  return rows.length ? toBase64Url(JSON.stringify(rows)) : '';
}

export function decodeItems(raw: string | null): CartItem[] {
  if (!raw) return [];
  try {
    const rows = JSON.parse(fromBase64Url(raw));
    if (!Array.isArray(rows)) return [];
    return rows.flatMap((r): CartItem[] => {
      if (!Array.isArray(r)) return [];
      const [name, sku, price, quantity, unit, discount] = r;
      if (typeof name !== 'string' || typeof price !== 'number' || typeof quantity !== 'number') return [];
      const disc = typeof discount === 'number' ? discount : 0;
      return [{
        name,
        sku: String(sku ?? ''),
        price,
        quantity,
        unit: typeof unit === 'string' ? unit : 'STK',
        discount: disc,
        total: price * quantity * (1 - disc / 100),
      }];
    });
  } catch {
    return [];
  }
}

export const readItemsFromURL = (search: string = window.location.search) =>
  decodeItems(new URLSearchParams(search).get(PARAM));

/* Customer, project and reference travel too, so the customer discount matches in the summary. */
export interface SharedCustomer { customer: Customer; project: Project | null; reference: string }
const CUSTOMER_PARAM = 'customer';

let liveCustomer: SharedCustomer | null = null;
export const setLiveSharedCustomer = (c: SharedCustomer | null) => { liveCustomer = c; };
export const getLiveSharedCustomer = () => liveCustomer;

export function readCustomerFromURL(search: string = window.location.search): SharedCustomer | null {
  const raw = new URLSearchParams(search).get(CUSTOMER_PARAM);
  if (!raw) return null;
  try {
    const v = JSON.parse(fromBase64Url(raw));
    if (!v || typeof v !== 'object' || !v.customer || typeof v.customer.name !== 'string') return null;
    return { customer: v.customer, project: v.project ?? null, reference: typeof v.reference === 'string' ? v.reference : '' };
  } catch {
    return null;
  }
}

/** Sets or clears ?items= and ?customer= on a link being built, so a stale value never lingers. */
export function applyItemsToURL(url: string, items: CartItem[], customer: SharedCustomer | null = null): string {
  const u = new URL(url);
  const encoded = encodeItems(items);
  if (encoded) u.searchParams.set(PARAM, encoded);
  else u.searchParams.delete(PARAM);
  if (customer) u.searchParams.set(CUSTOMER_PARAM, toBase64Url(JSON.stringify(customer)));
  else u.searchParams.delete(CUSTOMER_PARAM);
  return u.toString();
}
