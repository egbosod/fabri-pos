import type { OrderLineState } from '../components/OrderLineRow';
import type { OrderLineState as SwipeableOrderLineState } from '../components/SwipeableOrderItem';
import type { ItemMetadata } from '../components/pricingUtils';

export type { OrderLineState, SwipeableOrderLineState, ItemMetadata };

export interface Customer {
  id: string;
  name: string;
  customerNumber: string;
  type: 'Proff' | 'Privat';
  discountRate?: number;
  category?: string;
  /** Mock-only balances (kr, as formatted strings) carried over from the customer picker. */
  totalBalance?: string;
  invoicedBalance?: string;
  dueBalance?: string;
}

export interface Project {
  id: string;
  nr: string;
  ekstNr: string;
  navn: string;
  adresse: string;
  postnr: string;
  utlopsdato: string;
}

export type RowState = 'normal' | 'return' | 'returned' | 'delete' | 'deleted';

export interface ProductItem {
  id: number;
  varenr: string;
  varetekst: string;
  leverandor: string;
  pris: string;
  beholdning: string | null;
  info: string[];
  isNonStock: boolean;
  state: RowState;
}

export interface CartItem {
  name: string;
  sku: string;
  priceInfo?: {
    priceString: string;
    numericPrice: number;
    formattedPrice: string;
  };
  price: number;
  quantity: number;
  unit: string;
  discount: number;
  total: number;
  smartPrice?: number;
  pricingMethod?: string;
  state?: OrderLineState;
  label?: {
    text: string;
    color: string;
    bgColor: string;
  };
}

/** An open customer invoice that can be picked up for payment in the sale. */
export interface InvoiceForPayment {
  id: string;
  number: string;
  dueDate: string;
  customerRef: string;
  total: number;
  prepaid: number;
  /** 'account' = a fixed-amount account payment; 'creditNote' = a negative invoice. */
  kind?: 'account' | 'creditNote';
}

export interface OrderGroupData {
  id: string;
  type: 'handterminal' | 'order';
  status?: 'AggregatedHandOpen' | 'AggregatedOrderClosed' | 'Invoice' | 'normal';
  /** Set when status is 'Invoice'; the group's single line carries the remaining amount. */
  invoice?: InvoiceForPayment;
  orderNumber?: string;
  orderDate: string;
  customerName?: string;
  projectName?: string;
  phoneNumber?: string;
  total: number;
  prepaidAmount?: number;
  remainingAmount?: number;
  paymentStatus?: string;
  paymentStatusVariant?: 'partial' | 'full' | 'pending' | 'unpaid';
  itemCount: number;
  badge?: string;
  label?: {
    text: string;
    borderColor: string;
  };
  showRemoveButton?: boolean;
  items: {
    id?: string;
    name: string;
    sku: string;
    quantity: number;
    unit: string;
    price: number;
    discount?: number;
    total: number;
    originalTotal?: number;
    state?: OrderLineState;
    isDeleted?: boolean;
    label?: {
      text: string;
      color: string;
      bgColor: string;
    };
    metadata?: ItemMetadata;
  }[];
}

export type ModalName =
  | 'customer'
  | 'pda'
  | 'pickup'
  | 'inventory'
  | 'pricecheck-inventory'
  | 'payment'
  | 'config'
  | 'faktura'
  | 'account-payment'
  | 'switch-user'
  | 'hovedordre'
  | 'packing-slip-signature'
  | 'parked'
  | 'delivery-note';

export interface PaymentTotals {
  subtotal: number;
  discount: number;
  total: number;
  itemCount: number;
  returnAmount: number;
  /** Customer-level discount in whole units, taken after item discounts. */
  customerDiscount?: number;
  customerDiscountRate?: number;
}

/** Customer discount in whole units, on the amount left after item discounts. */
export function calcCustomerDiscount(netAmount: number, ratePercent = 0): number {
  return ratePercent > 0 && netAmount > 0 ? Math.round(netAmount * (ratePercent / 100)) : 0;
}

/* ─── VIP card (Aspect4 DK / Prototypes B & C) ─────────────────────────────── */

export type VipCardStatus = 'open' | 'blocked';

/**
 * Payload returned by the VIP card reader (aspect4-pos-proxy).
 * Simulated in the prototype via the Ctrl+< shortcut.
 */
export interface VipCardData {
  /** Raw VIP card id / barcode */
  cardId: string;
  /** Customer number used to look up the customer record */
  customerId: string;
  customerName: string;
  status: VipCardStatus;
  /** Numeric — formatted at render time only */
  creditLimit: number;
  projectRequired: boolean;
  requisitionRequired: boolean;
  address?: { line1: string; line2?: string; postalCode: string; city: string };
  /** Every VIP field except Navn is marked mandatory (asterisk) */
  allFieldsMandatory?: boolean;
  /** Blocked concept variant: the notice reads "remove items or remove card"
   * instead of the usual hard/soft block copy, and the credit panel keeps its
   * default (non-danger) styling — no red border, no "Over credit limit" line. */
  blockedResolvableByRemovingItems?: boolean;
}

export type PaymentMethod = 'card' | 'cash' | 'vipps' | 'klarna' | 'deliveryNote' | null;

export interface PaymentEntry {
  id: string;
  method: PaymentMethod;
  amount: number;
  methodLabel: string;
  reversed?: boolean;
  /** Reversal in progress (payment cases): still counted as paid until it lands as reversed. */
  reversing?: boolean;
  /** Missing = succeeded. Cash succeeds at once; card/Vipps/Klarna go through the terminal. */
  status?: 'processing' | 'success' | 'failed';
  /** Terminal reference shown under the method name */
  reference?: string;
}
