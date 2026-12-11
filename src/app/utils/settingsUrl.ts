// Single source of truth for mapping SettingsContext state <-> shareable URL query params.
// Keeping the mapping in one spec array (SHARED_SETTINGS) means readSettingsFromURL and
// buildShareURL can never drift out of sync with each other.

// D starts as a copy of A (see isFlowA) and diverges in the "Get customer" part of the customer modal.
// X starts as a copy of D: the place where improvements are collected.
export type SwitchUserFlow = 'A' | 'B' | 'C' | 'D' | 'X';
/** Prototype D is a copy of A: every A behaviour applies to D unless explicitly branched. */
export const isFlowA = (flow: SwitchUserFlow): boolean => flow === 'A' || flow === 'D' || flow === 'X';
/** Prototype X is a copy of D: every D behaviour applies to X unless explicitly branched. */
/** Prototype A + Nexstep only (not D/X): a mandatory customer reference stands in for a customer. */
export const referenceOnlyPayment = (flow: SwitchUserFlow, erp: string): boolean => flow === 'A' && erp === 'Nexstep';

export const isFlowD = (flow: SwitchUserFlow): boolean => flow === 'D' || flow === 'X';
/** Price-check lock concept paired with a flow (D reuses A's). */
export const lockConceptForFlow = (flow: SwitchUserFlow): PriceCheckLockConcept => (flow === 'D' || flow === 'X' ? 'A' : flow);
// Where the Hovedordre trigger lives. Independent of SwitchUserFlow.
//   A = action bar only   B = sidebar, shown disabled up front   C = sidebar, only once a customer exists
export type HovedordrePlacement = 'A' | 'B' | 'C';
// How a customer is fetched from an external ERP source in the select-customer modal.
//   A = toggle inside the search results, fetch happens automatically
//   B = toggle in the modal header, plus an explicit "Get customer" button
export type CustomerSearchConcept = 'A' | 'B';
// Whether/how the price-check customer/project can be swapped once the basket has items.
//   A = no lock, swap freely (the "Add to Cart" mismatch modal is the only warning)
//   B = locked; the block modal adds a "Legg til varer i salg" shortcut next to "Lukk"
//   C = locked; same block modal as B without the shortcut, just relabeled "Lukk"
export type PriceCheckLockConcept = 'A' | 'B' | 'C';
// How a sale is parked and how parked sales are fetched. Independent of SwitchUserFlow.
//   A = Park in the header; parked sales in a header dropdown
//   B = Park top of the sidebar; Parked sales button beside the fetch actions, opens a modal
//   C = Park top of the sidebar with a Parked sales button directly below it, opens a modal
//   D = Park top of the sidebar as a split button: Park sale + a cart dropdown button for parked sales (modal)
//   E = Header like A, but two separate buttons: Park sale + "Parked sales" (icon, count, chevron); dropdown under the buttons
export type ParkingConcept = 'A' | 'B' | 'C' | 'D' | 'E';
/** Parking concept paired with a flow (X gets E: concept D's buttons in A's header spot). */
export const parkingConceptForFlow = (flow: SwitchUserFlow): ParkingConcept => (flow === 'X' ? 'E' : flow);
// Layout of the "Pickup order" (Hent ordre for betaling) view. Independent of SwitchUserFlow.
//   modal = centred modal   fullscreen = fills the whole screen
export type FetchOrdersLayout = 'modal' | 'fullscreen';
// How the order type (O / P / PN) is shown in Fetch orders. Independent of SwitchUserFlow.
//   off = not shown   column = own "Ordretype" column between customer and total
//   prefix = in front of the order number, e.g. "O # 520591"
export type OrderTypeDisplay = 'off' | 'column' | 'prefix';
// Unfinished payment card in the order window (partial payment). 1 = orange box, black text, cash with check.
//   2 = no box, failed card line in red in the summary, cash line in green without check.
//   3 = no box, failed card row in red in the summary, "Paid" above the total with a divider, orange toast on entry.
export type UnfinishedPaymentVersion = '1' | '2' | '3';
export type ErpScenario = 'Nexstep' | 'Trygg2000' | 'Aspect4' | 'Aspect4 DK' | 'AX' | 'IFS';
export const ERP_SCENARIOS: ErpScenario[] = ['Nexstep', 'Trygg2000', 'Aspect4', 'Aspect4 DK', 'AX', 'IFS'];
// Payment scenario cases (prototype control in the header). IDs follow PaymentFlowScenarios.md; append more as they are built.
export type PaymentCase = 'Default' | 'PAY-CASH-02' | 'Partial payment' | 'PAY-FINISH-07';
export const PAYMENT_CASES: PaymentCase[] = ['Default', 'PAY-CASH-02', 'Partial payment', 'PAY-FINISH-07'];
export const PAYMENT_CASE_LABELS: Record<PaymentCase, string> = {
  'Default': 'Default',
  'PAY-CASH-02': 'PAY-CASH-02 · Cash, partial',
  'Partial payment': 'Partial payment · order window + card failure',
  'PAY-FINISH-07': 'PAY-FINISH-07 · Finish fails',
};

/**
 * Pick order defaults per prototype. Switching prototype applies these (the toggles in
 * Settings can still be changed afterwards); a shared link only carries values that differ.
 *   A = full screen + order type 1 (column)   B = modal + order type 2 (prefix)
 * Other prototypes (C, D, X) keep the global defaults.
 */
export const pickOrderDefaultsForFlow = (
  flow: SwitchUserFlow,
): { fetchOrdersLayout: FetchOrdersLayout; orderTypeDisplay: OrderTypeDisplay } => {
  if (flow === 'A') return { fetchOrdersLayout: 'fullscreen', orderTypeDisplay: 'column' };
  if (flow === 'B') return { fetchOrdersLayout: 'modal', orderTypeDisplay: 'prefix' };
  return { fetchOrdersLayout: DEFAULT_SETTINGS.fetchOrdersLayout, orderTypeDisplay: DEFAULT_SETTINGS.orderTypeDisplay };
};

export interface SharedSettings {
  switchUserFlow: SwitchUserFlow;
  erpScenario: ErpScenario;
  paymentCase: PaymentCase;
  unfinishedPaymentVersion: UnfinishedPaymentVersion;
  hovedordrePlacement: HovedordrePlacement;
  customerSearchConcept: CustomerSearchConcept;
  priceCheckLockConcept: PriceCheckLockConcept;
  parkingConcept: ParkingConcept;
  fetchOrdersLayout: FetchOrdersLayout;
  orderTypeDisplay: OrderTypeDisplay;
  showFlowIndicator: boolean;
  allowCreateProject: boolean;
  allowCreateContactPerson: boolean;
  showExpiredProjectsToggle: boolean;
  showWarehouseTag: boolean;
  brandSyncEnabled: boolean;
  brandSyncDark: boolean;
  showPasswordOption: boolean;
  scanCustomerCard: boolean;
  twoFactorEnabled: boolean;
  showLoginButton: boolean;
  showTwoFactorButton: boolean;
  showForgotPassword: boolean;
}

export const DEFAULT_SETTINGS: SharedSettings = {
  switchUserFlow: 'C',
  erpScenario: 'Aspect4 DK',
  paymentCase: 'Default',
  unfinishedPaymentVersion: '3',
  hovedordrePlacement: 'B',
  customerSearchConcept: 'A',
  priceCheckLockConcept: 'A',
  parkingConcept: 'C',
  fetchOrdersLayout: 'modal',
  orderTypeDisplay: 'off',
  showFlowIndicator: true,
  allowCreateProject: false,
  allowCreateContactPerson: false,
  showExpiredProjectsToggle: false,
  showWarehouseTag: false,
  brandSyncEnabled: false,
  brandSyncDark: false,
  showPasswordOption: false,
  scanCustomerCard: true,
  twoFactorEnabled: true,
  showLoginButton: true,
  showTwoFactorButton: false,
  showForgotPassword: true,
};

function parseBoolean(raw: string): boolean | undefined {
  const v = raw.toLowerCase();
  if (v === '1' || v === 'true' || v === 'yes') return true;
  if (v === '0' || v === 'false' || v === 'no') return false;
  return undefined;
}

function serializeBoolean(value: boolean): string {
  return value ? '1' : '0';
}

function makeEnumParser<T extends string>(allowed: readonly T[]) {
  return (raw: string): T | undefined => {
    const match = allowed.find(a => a.toLowerCase() === raw.toLowerCase());
    return match;
  };
}

interface SettingSpec<K extends keyof SharedSettings> {
  key: K;
  param: string;
  parse(raw: string): SharedSettings[K] | undefined;
  serialize(value: SharedSettings[K]): string;
}

type AnySettingSpec = { [K in keyof SharedSettings]: SettingSpec<K> }[keyof SharedSettings];

// Order matches the SharedSettings field order in the plan.
const SHARED_SETTINGS: AnySettingSpec[] = [
  {
    key: 'switchUserFlow',
    param: 'flow',
    parse: makeEnumParser<SwitchUserFlow>(['A', 'B', 'C', 'D', 'X']),
    serialize: v => v,
  },
  {
    key: 'erpScenario',
    param: 'erp',
    parse: makeEnumParser<ErpScenario>(ERP_SCENARIOS),
    serialize: v => v,
  },
  {
    key: 'paymentCase',
    param: 'paymentcase',
    parse: makeEnumParser<PaymentCase>(PAYMENT_CASES),
    serialize: v => v,
  },
  {
    key: 'unfinishedPaymentVersion',
    param: 'unfinished',
    parse: makeEnumParser<UnfinishedPaymentVersion>(['1', '2', '3']),
    serialize: v => v,
  },
  {
    key: 'hovedordrePlacement',
    param: 'hovedordre',
    parse: makeEnumParser<HovedordrePlacement>(['A', 'B', 'C']),
    serialize: v => v,
  },
  {
    key: 'customerSearchConcept',
    param: 'kundesok',
    parse: makeEnumParser<CustomerSearchConcept>(['A', 'B']),
    serialize: v => v,
  },
  {
    key: 'priceCheckLockConcept',
    param: 'pclock',
    parse: makeEnumParser<PriceCheckLockConcept>(['A', 'B', 'C']),
    serialize: v => v,
  },
  {
    key: 'parkingConcept',
    param: 'parkering',
    parse: makeEnumParser<ParkingConcept>(['A', 'B', 'C', 'D', 'E']),
    serialize: v => v,
  },
  {
    key: 'fetchOrdersLayout',
    param: 'hentordre',
    parse: makeEnumParser<FetchOrdersLayout>(['modal', 'fullscreen']),
    serialize: v => v,
  },
  {
    key: 'orderTypeDisplay',
    param: 'ordretype',
    parse: makeEnumParser<OrderTypeDisplay>(['off', 'column', 'prefix']),
    serialize: v => v,
  },
  {
    key: 'showFlowIndicator',
    param: 'flowindicator',
    parse: parseBoolean,
    serialize: serializeBoolean,
  },
  {
    key: 'allowCreateProject',
    param: 'nyttprosjekt',
    parse: parseBoolean,
    serialize: serializeBoolean,
  },
  {
    key: 'allowCreateContactPerson',
    param: 'nykontakt',
    parse: parseBoolean,
    serialize: serializeBoolean,
  },
  {
    key: 'showExpiredProjectsToggle',
    param: 'utgatte',
    parse: parseBoolean,
    serialize: serializeBoolean,
  },
  {
    key: 'showWarehouseTag',
    param: 'lager',
    parse: parseBoolean,
    serialize: serializeBoolean,
  },
  {
    key: 'brandSyncEnabled',
    param: 'brandsync',
    parse: parseBoolean,
    serialize: serializeBoolean,
  },
  {
    key: 'brandSyncDark',
    param: 'brandsyncdark',
    parse: parseBoolean,
    serialize: serializeBoolean,
  },
  {
    key: 'showPasswordOption',
    param: 'passord',
    parse: parseBoolean,
    serialize: serializeBoolean,
  },
  {
    key: 'scanCustomerCard',
    param: 'scan',
    parse: parseBoolean,
    serialize: serializeBoolean,
  },
  {
    key: 'twoFactorEnabled',
    param: '2fa',
    parse: parseBoolean,
    serialize: serializeBoolean,
  },
  {
    key: 'showLoginButton',
    param: 'loginbtn',
    parse: parseBoolean,
    serialize: serializeBoolean,
  },
  {
    key: 'showTwoFactorButton',
    param: '2fabtn',
    parse: parseBoolean,
    serialize: serializeBoolean,
  },
  {
    key: 'showForgotPassword',
    param: 'glemtpassord',
    parse: parseBoolean,
    serialize: serializeBoolean,
  },
];

/**
 * Parse settings out of a location.search string. Unknown params and invalid
 * values are silently ignored (never throws) so a stale/hand-edited link
 * degrades gracefully to defaults for the affected fields.
 */
export function readSettingsFromURL(search: string): Partial<SharedSettings> {
  const params = new URLSearchParams(search);
  const result: Partial<SharedSettings> = {};

  for (const spec of SHARED_SETTINGS) {
    const raw = params.get(spec.param);
    if (raw === null) continue;
    try {
      const value = spec.parse(raw);
      if (value !== undefined) {
        (result as Record<string, unknown>)[spec.key] = value;
      }
    } catch {
      // Ignore malformed values — never throw from a URL parse.
    }
  }

  return result;
}

/**
 * Build an absolute, shareable URL that reproduces the given settings.
 * Only non-default values are emitted. Preserves the current pathname and
 * any existing non-settings query params (e.g. modal, kunde, prosjekt, sok).
 */
export function buildShareURL(settings: SharedSettings, loc: Location = window.location): string {
  const params = new URLSearchParams(loc.search);
  const settingsParamNames = new Set(SHARED_SETTINGS.map(s => s.param));

  // Strip any existing settings params so we can re-add only what's non-default.
  for (const name of settingsParamNames) {
    params.delete(name);
  }

  // Pick order settings are compared against the current prototype's defaults, so the
  // receiver (who starts from that prototype's defaults) ends up with the same layout.
  const flowDefaults = pickOrderDefaultsForFlow(settings.switchUserFlow);
  for (const spec of SHARED_SETTINGS) {
    const value = settings[spec.key];
    const defaultValue =
      spec.key === 'fetchOrdersLayout' || spec.key === 'orderTypeDisplay' ? flowDefaults[spec.key] : DEFAULT_SETTINGS[spec.key];
    if (value !== defaultValue) {
      params.set(spec.param, spec.serialize(value as never));
    }
  }

  const query = params.toString();
  return `${loc.origin}${loc.pathname}${query ? `?${query}` : ''}`;
}
