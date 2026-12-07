import React, { useState, useEffect, useRef, useCallback } from 'react';
import svgPaths from "../imports/svg-cyizkdbmkk";
import barcodeSvgPaths from "../../imports/Iconbutton-1/svg-rwq2qa5anz";
import { useLanguage } from '../contexts/LanguageContext';
import { useSettings } from '../contexts/SettingsContext';
import { Plus } from 'lucide-react';
import { CreateNewContactPersonModal, ContactPersonData } from './CreateNewContactPersonModal';
import { CreateNewProjectModal, NewProjectData } from './CreateNewProjectModal';
import { ModalCTAFooter } from './ModalCTAFooter';
import { Switch } from './ui/switch';
import { playBarcodeBeep } from '../utils/scanSound';
import type { VipCardData } from '../types/pos';
import { formatAmount } from '../utils/formatAmount';
import { posToast } from '../utils/posToast';
import { EgList, type EgListRow, type EgListSection } from './EgList';
import { isFlowA, isFlowD, referenceOnlyPayment } from '../utils/settingsUrl';

// ─── Interfaces ───────────────────────────────────────────────────────────────

/**
 * Data returned by the Aspect4 customer card scanner.
 * Exported so RootLayout can import and type the state correctly.
 */
export interface ScannedCardData {
  /** Customer number used to look up the customer record */
  customerNumber: string;
  /** Contact person name pre-filled from the card */
  contactPerson: string;
  /** Optional project number embedded in the card */
  projectNr?: string;
  /** Optional requisition number embedded in the card */
  requisitionNumber?: string;
  /** The raw card barcode/ID (for audit / display) */
  cardId: string;
}

interface Customer {
  id: string;
  name: string;
  customerNumber: string;
  type: 'Proff' | 'Privat';
  discountRate?: number;
  category?: string;
  mobile?: string;
  email?: string;
  street?: string;
  postalCode?: string;
  city?: string;
  creditLimit?: string;
  availableCredit?: string;
  totalBalance?: string;
  invoicedBalance?: string;
  dueBalance?: string;
}

interface Project {
  id: string;
  nr: string;
  ekstNr: string;
  navn: string;
  kategori: string;
  adresse: string;
  postnr: string;
  sted: string;
  utlopsdato: string;
  // optional fields for newly created projects
  address2?: string;
  contactPerson?: string;
  email?: string;
  phoneNumber?: string;
}

interface CustomerSelectionModalProps {
  onClose: () => void;
  onConfirm: (customer: Customer | null, project?: Project, reference?: string) => void;
  isPriceCheckMode?: boolean;
  /** Pre-populated data from a physical card scan (Aspect4) */
  scannedCardData?: ScannedCardData | null;
  /** Called once the scanned data has been applied to the form */
  onCardDataProcessed?: () => void;
  /** Active VIP card for this sale — puts the modal into VIP mode (Aspect4 DK / Prototypes B & C) */
  vipCard?: VipCardData | null;
  /** The card was just scanned and not confirmed yet, so it can't be removed. */
  vipCardPending?: boolean;
  /** Running sale total, used as "Used" in the VIP credit panel (live per line item) */
  saleTotal?: number;
  /** Clears the VIP card from the sale (Flow 3) */
  onVipRemoved?: () => void;
  /** Marks a blocked VIP card as acknowledged by the cashier (Flow 1) */
  onVipAcknowledged?: () => void;
  /**
   * Prototype C (true): a blocked card can be acknowledged and the sale carries
   * on (Flow 1). Prototype B (false): a blocked card is a hard stop — removing
   * the card is the only way forward, so dismissing never acknowledges it.
   */
  blockedOverridable?: boolean;
  /**
   * Prototypes A and C (true): the VIP delivery address is three free-text
   * "Leveringsadresse" lines — the first always mandatory, the other two never.
   * Prototype B (false): Adresse plus a Postnummer / Poststed pair.
   */
  stackedDeliveryAddress?: boolean;
  /**
   * Reports whether the "Søk kundekort" scan panel is open. Prototype C gates
   * the fake VIP card scan on it: the scan only lands if the cashier has put
   * the till into card-search mode first, the way a real reader would.
   */
  onCardScanPanelChange?: (open: boolean) => void;
  /** Customer already on the sale — reopening the modal starts from it */
  initialCustomer?: { id: string } | null;
  /** Project already on the sale — reopening the modal starts from it */
  initialProject?: { id: string } | null;
  /** Prototype A + Nexstep: previously confirmed customer reference */
  initialReference?: string;
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

const baseMockCustomers: Customer[] = [
  { id: '1',  name: 'Fenriz Nattgaard',      customerNumber: '399999', type: 'Proff',  discountRate: 15, category: 'Byggmestre',    mobile: '+47 911 66 666', email: 'fenriz@darkthrone.no',     street: 'Trandalsvegen 12',   postalCode: '1890', city: 'Rakkestad',  creditLimit: '50 000',  availableCredit: '32 450',  totalBalance: '17 550',  invoicedBalance: '12 300',  dueBalance: '5 250' },
  { id: '2',  name: 'Varg Grimfjell',        customerNumber: '400000', type: 'Proff',  discountRate: 20, category: 'Byggmestre',    mobile: '+47 922 77 777', email: 'varg@burzum.no',           street: 'Svartskogsveien 1',  postalCode: '5353', city: 'Straume',    creditLimit: '80 000',  availableCredit: '61 200',  totalBalance: '18 800',  invoicedBalance: '14 600',  dueBalance: '4 200' },
  { id: '3',  name: 'Abbath Blodskjegg',     customerNumber: '400001', type: 'Proff',  discountRate: 18, category: 'Elektrikere',   mobile: '+47 933 88 888', email: 'abbath@immortal.no',       street: 'Isfjellveien 66',    postalCode: '5700', city: 'Voss',       creditLimit: '40 000',  availableCredit: '28 750',  totalBalance: '11 250',  invoicedBalance: '8 900',   dueBalance: '2 350' },
  { id: '4',  name: 'Grutle Jernbjørn',      customerNumber: '400002', type: 'Proff',  discountRate: 12, category: 'Tømrere',       mobile: '+47 944 99 999', email: 'grutle@enslaved.no',       street: 'Runevegen 42',       postalCode: '5527', city: 'Haugesund',  creditLimit: '60 000',  availableCredit: '44 000',  totalBalance: '16 000',  invoicedBalance: '11 500',  dueBalance: '4 500' },
  { id: '5',  name: 'Ihsahn Svartskov',      customerNumber: '400003', type: 'Proff',  discountRate: 22, category: 'Rørleggere',    mobile: '+47 955 11 111', email: 'ihsahn@emperor.no',        street: 'Tronfjellgata 7',    postalCode: '2400', city: 'Elverum',    creditLimit: '70 000',  availableCredit: '55 300',  totalBalance: '14 700',  invoicedBalance: '10 200',  dueBalance: '4 500' },
  { id: '6',  name: 'Satyr Wølfhausen',      customerNumber: '400004', type: 'Proff',  discountRate: 16, category: 'Byggmestre',    mobile: '+47 966 22 222', email: 'satyr@satyricon.no',       street: 'Ulveskogenveien 3',  postalCode: '0694', city: 'Oslo',       creditLimit: '90 000',  availableCredit: '72 100',  totalBalance: '17 900',  invoicedBalance: '13 400',  dueBalance: '4 500' },
  { id: '7',  name: 'Gaahl Vindsval',        customerNumber: '400005', type: 'Proff',  discountRate: 14, category: 'Malere',        mobile: '+47 977 33 333', email: 'gaahl@gorgoroth.no',       street: 'Fjellheimsvegen 19', postalCode: '5700', city: 'Voss',       creditLimit: '35 000',  availableCredit: '22 800',  totalBalance: '12 200',  invoicedBalance: '9 100',   dueBalance: '3 100' },
  { id: '8',  name: 'Shagrath Dødsbann',     customerNumber: '400006', type: 'Proff',  discountRate: 19, category: 'Elektrikere',   mobile: '+47 988 44 444', email: 'shagrath@dimmuborgir.no', street: 'Borghjemsgata 66',   postalCode: '0562', city: 'Oslo',       creditLimit: '55 000',  availableCredit: '38 500',  totalBalance: '16 500',  invoicedBalance: '12 800',  dueBalance: '3 700' },
  { id: '9',  name: 'Samoth Tyrannhammer',   customerNumber: '400007', type: 'Proff',  discountRate: 11, category: 'Tømrere',       mobile: '+47 999 55 555', email: 'samoth@emperor.no',        street: 'Hammerfjellet 4',    postalCode: '2400', city: 'Elverum',    creditLimit: '45 000',  availableCredit: '31 600',  totalBalance: '13 400',  invoicedBalance: '10 100',  dueBalance: '3 300' },
  { id: '10', name: 'Nocturno Skjervheim',   customerNumber: '400008', type: 'Proff',  discountRate: 17, category: 'Rørleggere',    mobile: '+47 900 66 666', email: 'nocturno@darkthrone.no',   street: 'Kuldedalen 11',      postalCode: '1890', city: 'Rakkestad',  creditLimit: '30 000',  availableCredit: '18 200',  totalBalance: '11 800',  invoicedBalance: '8 600',   dueBalance: '3 200' },
  { id: '11', name: 'Demonaz Hreggviðr',     customerNumber: '400009', type: 'Proff',  discountRate: 25, category: 'Byggmestre',    mobile: '+47 901 77 777', email: 'demonaz@immortal.no',      street: 'Blizzardveien 88',   postalCode: '5700', city: 'Voss',       creditLimit: '100 000', availableCredit: '84 000',  totalBalance: '16 000',  invoicedBalance: '11 200',  dueBalance: '4 800' },
  { id: '12', name: 'Hellhammer Tronstad',   customerNumber: '400010', type: 'Proff',  discountRate: 13, category: 'Elektrikere',   mobile: '+47 902 88 888', email: 'hellhammer@mayhem.no',     street: 'Kaosgata 6',         postalCode: '0475', city: 'Oslo',       creditLimit: '65 000',  availableCredit: '49 900',  totalBalance: '15 100',  invoicedBalance: '11 300',  dueBalance: '3 800' },
  { id: '13', name: 'Mortiis Bergstad',      customerNumber: '400011', type: 'Privat', discountRate: 5,  category: 'Forbrukersalg', mobile: '+47 903 99 999', email: 'mortiis@underworld.no',    street: 'Fjellhula 2',        postalCode: '3830', city: 'Kviteseid' },
  { id: '14', name: 'Silenoz Grimstad',      customerNumber: '400012', type: 'Privat', discountRate: 3,  category: 'Forbrukersalg', mobile: '+47 904 11 111', email: 'silenoz@dimmuborgir.no',   street: 'Mørketidsvegen 5',   postalCode: '4876', city: 'Grimstad' },
  { id: '15', name: 'Trym Torvet',           customerNumber: '400013', type: 'Privat', discountRate: 0,  category: 'Forbrukersalg', mobile: '+47 905 22 222', email: 'trym@emperor.no',          street: 'Moseveien 9',        postalCode: '2400', city: 'Elverum' },
  { id: '16', name: 'Infernus Mørkdal',      customerNumber: '400014', type: 'Proff',  discountRate: 21, category: 'Byggmestre',    mobile: '+47 906 33 333', email: 'infernus@gorgoroth.no',    street: 'Avgrunnsveien 13',   postalCode: '5058', city: 'Bergen',     creditLimit: '75 000',  availableCredit: '56 300',  totalBalance: '18 700',  invoicedBalance: '14 100',  dueBalance: '4 600' },
  { id: '17', name: 'Ivar Blodøks',          customerNumber: '400015', type: 'Proff',  discountRate: 10, category: 'Tømrere',       mobile: '+47 907 44 444', email: 'ivar@enslaved.no',         street: 'Ragnarbakken 31',    postalCode: '5527', city: 'Haugesund',  creditLimit: '42 000',  availableCredit: '27 700',  totalBalance: '14 300',  invoicedBalance: '10 700',  dueBalance: '3 600' },
  { id: '18', name: 'Nergal Khaosfjord',     customerNumber: '400016', type: 'Privat', discountRate: 2,  category: 'Forbrukersalg', mobile: '+47 908 55 555', email: 'nergal@behemoth.no',       street: 'Kaosholmen 7',       postalCode: '0150', city: 'Oslo' },
  { id: '19', name: 'Erkekjetter Svartskau', customerNumber: '400017', type: 'Proff',  discountRate: 9,  category: 'Malere',        mobile: '+47 909 66 666', email: 'erkekjetter@kvist.no',     street: 'Svartskauvegen 44',  postalCode: '2150', city: 'Årnes',      creditLimit: '28 000',  availableCredit: '14 500',  totalBalance: '13 500',  invoicedBalance: '10 200',  dueBalance: '3 300' },
  { id: '20', name: 'Maniac Skadesmann',     customerNumber: '400018', type: 'Privat', discountRate: 0,  category: 'Forbrukersalg', mobile: '+47 910 77 777', email: 'maniac@mayhem.no',         street: 'Skarvetoppen 1',     postalCode: '3560', city: 'Hemsedal' },
  { id: '21', name: 'Snorre Fjellstad',      customerNumber: '400019', type: 'Proff',  discountRate: 10, category: 'Byggmestre',    mobile: '+47 944 11 111', email: 'snorre@fjellstad.no',      street: 'Fjellveien 8',       postalCode: '2680', city: 'Vågå' },
  { id: '22', name: 'Snorre Haugen',         customerNumber: '400020', type: 'Privat', discountRate: 0,  category: 'Forbrukersalg', mobile: '+47 955 22 222', email: 'snorre@haugen.no',         street: 'Haugvegen 21',       postalCode: '2850', city: 'Lena' },
  { id: '23', name: 'Snorre Vik Tømrer',     customerNumber: '400021', type: 'Proff',  discountRate: 12, category: 'Tømrere',       mobile: '+47 966 33 333', email: 'snorre@viktomrer.no',      street: 'Vikaveien 3',        postalCode: '3550', city: 'Gol' },
];

// Prototype: about half of the customers get a random discount of 0.5-10 %, the rest none.
// Rolled once per page load, so a customer keeps the same rate while the prototype is open.
const mockCustomers: Customer[] = baseMockCustomers.map(c => ({
  ...c,
  discountRate: Math.random() < 0.5 ? Math.round((0.5 + Math.random() * 9.5) * 10) / 10 : 0,
}));

// Customers that exist only in the external ERP, not in the local register.
// Unreachable by normal search — searching 12345 returns nothing until
// "Specific customer number" is switched on, which is the point of the concept.
const erpOnlyProjects: Project[] = [
  { id: 'erp-p1', nr: '12345', ekstNr: '', navn: 'Takrenovering Rogne gård', kategori: 'Byggmestre', adresse: 'Byggerivegen 43', postnr: '2653', sted: 'Vestre Gausdal', utlopsdato: '31.12.2026' },
];

const erpOnlyCustomers: Customer[] = [
  { id: 'erp-1', name: 'Snorre Rogne', customerNumber: '12345', type: 'Proff', discountRate: 7, category: 'Byggmestre', mobile: '+47 915 12 345', email: 'snorre@rogne.no', street: 'Byggerivegen 43', postalCode: '2653', city: 'Vestre Gausdal', creditLimit: '25 000', availableCredit: '25 000', totalBalance: '0', invoicedBalance: '0', dueBalance: '0' },
];

const mockProjects: Project[] = [
  { id: '1', nr: '399999', ekstNr: '1337', navn: 'Byggmester Snorre Rogne', kategori: 'Byggmestre', adresse: 'Byggerivegen 43', postnr: '2653', sted: 'Vestre Gausdal', utlopsdato: '31.12.2026' },
  { id: '2', nr: '310601', ekstNr: '', navn: 'Snorre Rogne forbruker', kategori: 'Forbrukersalg', adresse: 'Veståsvegen 43', postnr: '2821', sted: 'Gjøvik', utlopsdato: '31.12.2026' },
  { id: '3', nr: '240209', ekstNr: '2048', navn: 'Snorre Fredrik Cystad', kategori: 'Forbrukersalg', adresse: 'Vestbygvegen 21', postnr: '2565', sted: 'Stange', utlopsdato: '30.06.2027' },
  { id: '4', nr: '240210', ekstNr: '3142', navn: 'Snorre Birger Pettersen', kategori: 'Forbrukersalg', adresse: 'Huldrevegen 432', postnr: '5698', sted: 'Lillehammer', utlopsdato: '15.09.2027' },
  { id: '5', nr: '76589', ekstNr: '', navn: 'Tilbygg skolekjøkken', kategori: 'Byggmestre', adresse: 'Skolevegen 8', postnr: '2000', sted: 'Lillestrøm', utlopsdato: '20.08.2027' },
  { id: '6', nr: '76712', ekstNr: '4096', navn: 'Kontorbygg Teknologiparken', kategori: 'Elektrikere', adresse: 'Innovasjonsveien 3', postnr: '7034', sted: 'Trondheim', utlopsdato: '31.12.2026' },
  { id: '7', nr: '76845', ekstNr: '5001', navn: 'Rehabilitering gamlehjem', kategori: 'Rørleggere', adresse: 'Omsorgsveien 22', postnr: '5003', sted: 'Bergen', utlopsdato: '10.11.2026' },
  { id: '8', nr: '76923', ekstNr: '', navn: 'Parkeringshus Vikingsenteret', kategori: 'Byggmestre', adresse: 'Vikingvegen 50', postnr: '4050', sted: 'Sola', utlopsdato: '28.02.2027' },
  { id: '9', nr: '77014', ekstNr: '6128', navn: 'Leiligheter Fjordutsikt', kategori: 'Byggmestre', adresse: 'Strandpromenaden 7', postnr: '5200', sted: 'Os', utlopsdato: '15.05.2027' },
  { id: '11', nr: '75210', ekstNr: '', navn: 'Utbygging Havnelageret', kategori: 'Byggmestre', adresse: 'Kaiveien 5', postnr: '4006', sted: 'Stavanger', utlopsdato: '30.06.2026' },
  { id: '12', nr: '74388', ekstNr: '3310', navn: 'Renovering Kirkegata 12', kategori: 'Tømrere', adresse: 'Kirkegata 12', postnr: '0153', sted: 'Oslo', utlopsdato: '15.03.2026' },
  { id: '13', nr: '73950', ekstNr: '', navn: 'Nytt tak Bakkeløkka', kategori: 'Byggmestre', adresse: 'Bakkeløkka 9', postnr: '2317', sted: 'Hamar', utlopsdato: '31.12.2025' },
  { id: '10', nr: '77156', ekstNr: '7256', navn: 'Industribygg Næringspark', kategori: 'Tømrere', adresse: 'Industriveien 18', postnr: '3611', sted: 'Kongsberg', utlopsdato: '30.04.2027' },
];

// Dates are dd.mm.yyyy. Compared against the real current date.
function isExpired(utlopsdato: string): boolean {
  const [d, m, y] = utlopsdato.split('.').map(Number);
  if (!d || !m || !y) return false;
  const end = new Date(y, m - 1, d, 23, 59, 59);
  return end.getTime() < Date.now();
}

const MOCK_CONTACTS = [
  { id: 1, navn: 'Ariel Havmøy', tittel: 'Prosjektleder' },
  { id: 2, navn: 'Simba Løvansen', tittel: 'Innkjøpsansvarlig' },
  { id: 3, navn: 'Elsa Frostheim', tittel: 'Anleggskoordinator' },
  { id: 4, navn: 'Woody Cowboygaard', tittel: 'Driftsleder' },
  { id: 5, navn: 'Moana Havdatter', tittel: 'Prosjektingeniør' },
];

// ─── Scan Card Button ─────────────────────────────────────────────────────────

function SpecificNumberToggle({ checked, onChange, label, asButton, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; asButton?: boolean; disabled?: boolean }) {
  const { t } = useLanguage();
  const [hover, setHover] = useState(false);
  // Prototype D: a one-off secondary button. It turns specific-number mode on and returns to its default look.
  // Fabri design system: Button / Secondary / Normal.
  if (asButton) {
    return (
      <div style={{ padding: '8px 14px', flexShrink: 0 }}>
        <button
          onClick={() => { onChange(true); setHover(false); }}
          disabled={disabled}
          onMouseDown={e => e.preventDefault()}
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
          style={{
            // Disabled look matches the disabled Confirm button (secondary fill, 60% opacity); the border stays transparent so the size doesn't change.
            background: disabled ? 'var(--secondary)' : hover ? '#F1F0F1' : '#FFFFFF',
            color: disabled ? 'var(--secondary-foreground)' : '#101115',
            border: `1px solid ${disabled ? 'transparent' : '#C7C7C8'}`,
            opacity: disabled ? 0.6 : 1,
            borderRadius: 5,
            height: 40,
            padding: '6px 13px',
            fontFamily: "'Montserrat', sans-serif",
            fontWeight: 600,
            fontSize: 13,
            lineHeight: 1.75,
            whiteSpace: 'nowrap',
            cursor: disabled ? 'not-allowed' : 'pointer',
          }}
        >
          {label ?? t('specificCustomerNumber')}
        </button>
      </div>
    );
  }
  return (
    <label
      onMouseDown={e => e.preventDefault()}
      style={{ display: 'flex', alignItems: 'center', gap: 9, height: 48, padding: '0 14px', cursor: 'pointer', flexShrink: 0 }}
    >
      <Switch checked={checked} onCheckedChange={onChange} />
      <span style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-base)', color: 'var(--card-foreground)', whiteSpace: 'nowrap' }}>
        {label ?? t('specificCustomerNumber')}
      </span>
    </label>
  );
}

// Prototype B on AX: the Fetch/Sync action sits in the last column of the result row.
function RowActionButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      onMouseDown={e => { e.preventDefault(); e.stopPropagation(); }}
      style={{
        background: 'transparent',
        color: 'var(--primary)',
        border: '1px solid var(--primary)',
        borderRadius: 'var(--radius-button)',
        height: 32,
        padding: '0 12px',
        fontFamily: "'Montserrat', sans-serif",
        fontWeight: 600,
        fontSize: 'var(--text-base)',
        whiteSpace: 'nowrap',
        cursor: 'pointer',
      }}
    >
      {label}
    </button>
  );
}

// Prototype C on AX: a one-off "Sync" action instead of a mode toggle.
// Fabri design system: Button / Secondary / Normal (Standard, Hover, Inactive).
function SyncButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled: boolean }) {
  const [hover, setHover] = useState(false);
  return (
    <div style={{ padding: '8px 14px' }}>
      <button
        onClick={onClick}
        disabled={disabled}
        onMouseDown={e => e.preventDefault()}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        style={{
          // Black/Black 98, 95, 80, 30, 5 from the design system.
          background: disabled ? '#F1F0F1' : hover ? '#F1F0F1' : '#FFFFFF',
          color: disabled ? '#46464B' : '#101115',
          border: `1px solid ${disabled ? '#F9FAFA' : '#C7C7C8'}`,
          borderRadius: 5,
          height: 40,
          padding: '6px 13px',
          fontFamily: "'Montserrat', sans-serif",
          fontWeight: 600,
          fontSize: 13,
          lineHeight: 1.75,
          whiteSpace: 'nowrap',
          cursor: disabled ? 'not-allowed' : 'pointer',
        }}
      >
        <span style={{ opacity: disabled ? 0.6 : 1 }}>{label}</span>
      </button>
    </div>
  );
}

function GetCustomerButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  const { t } = useLanguage();
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      onMouseDown={e => e.preventDefault()}
      style={{
        background: disabled ? 'var(--secondary)' : 'var(--primary)',
        color: disabled ? 'var(--secondary-foreground)' : 'var(--primary-foreground)',
        opacity: disabled ? 0.6 : 1,
        border: 'none',
        borderRadius: 'var(--radius-button)',
        height: 48,
        padding: '6px 20px',
        fontFamily: "'Montserrat', sans-serif",
        fontWeight: 600,
        fontSize: 'var(--text-lg)',
        lineHeight: 1.75,
        whiteSpace: 'nowrap',
        cursor: disabled ? 'not-allowed' : 'pointer',
        flexShrink: 0,
      }}
    >
      {t('getCustomer')}
    </button>
  );
}

function ScanCardButton({ onClick, active = false }: { onClick: () => void; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      title="Skann kundekort"
      style={{
        background: active ? 'var(--primary)' : 'var(--card)',
        border: active ? '1px solid var(--primary)' : '1px solid var(--border)',
        borderRadius: 'var(--radius)',
        width: 48,
        height: 48,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        flexShrink: 0,
        transition: 'background 0.15s, border-color 0.15s',
        padding: 0,
      }}
      onMouseEnter={e => {
        if (!active) e.currentTarget.style.background = 'var(--secondary)';
      }}
      onMouseLeave={e => {
        if (!active) e.currentTarget.style.background = 'var(--card)';
      }}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <path d={barcodeSvgPaths.p1eb9d340} fill={active ? 'var(--primary-foreground)' : 'var(--card-foreground)'} />
      </svg>
    </button>
  );
}

// ─── Icons ────────────────────────────────────────────────────────────────────

function Group() {
  return (
    <div className="absolute bottom-[0.01%] left-0 right-0 top-0" data-name="Group">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 24 24">
        <g id="Group">
          <path clipRule="evenodd" d={svgPaths.p12a2d640} fill="var(--card-foreground)" fillRule="evenodd" />
          <path clipRule="evenodd" d={svgPaths.pb06def0} fill="var(--card-foreground)" fillRule="evenodd" />
          <path clipRule="evenodd" d={svgPaths.p9473200} fill="var(--card-foreground)" fillRule="evenodd" />
          <path clipRule="evenodd" d={svgPaths.p3c2a6d00} fill="var(--card-foreground)" fillRule="evenodd" />
          <path clipRule="evenodd" d={svgPaths.p3d2d8400} fill="var(--card-foreground)" fillRule="evenodd" />
          <path clipRule="evenodd" d={svgPaths.p109fd700} fill="var(--card-foreground)" fillRule="evenodd" />
          <path clipRule="evenodd" d={svgPaths.p144b3880} fill="var(--card-foreground)" fillRule="evenodd" />
          <path clipRule="evenodd" d={svgPaths.p23720400} fill="var(--card-foreground)" fillRule="evenodd" />
          <path clipRule="evenodd" d={svgPaths.p1b349c80} fill="var(--card-foreground)" fillRule="evenodd" />
          <path clipRule="evenodd" d={svgPaths.p2c963880} fill="var(--card-foreground)" fillRule="evenodd" />
        </g>
      </svg>
    </div>
  );
}

function Group3() {
  return (
    <div className="absolute bottom-[2.05%] left-0 right-0 top-0">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 14 14">
        <g id="Group 3">
          <path clipRule="evenodd" d={svgPaths.p2d8c2380} fill="var(--muted-foreground)" fillRule="evenodd" />
          <path clipRule="evenodd" d={svgPaths.p3d995300} fill="var(--muted-foreground)" fillRule="evenodd" />
        </g>
      </svg>
    </div>
  );
}

const PersonIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
    <circle cx="7" cy="4.5" r="2.5" stroke="var(--muted-foreground)" strokeWidth="1.2" />
    <path d="M2 12c0-2.761 2.239-5 5-5s5 2.239 5 5" stroke="var(--muted-foreground)" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

// ─── useAnchorRect ────────────────────────────────────────────────────────────

function useAnchorRect(ref: React.RefObject<HTMLElement | null>, active: boolean) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const update = useCallback(() => {
    if (ref.current) setRect(ref.current.getBoundingClientRect());
  }, [ref]);

  useEffect(() => {
    if (!active) { setRect(null); return; }
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [active, update]);

  return rect;
}

// ─── Customer Dropdown Table ──────────────────────────────────────────────────

const CUSTOMER_COLS = '80px 1fr 110px 1fr 150px';
const PROJECT_COLS = '80px 1fr 110px 1fr 150px';
// AX column structure, also used by the BrandSync table in Prototype C.
const CUSTOMER_COLS_AX = '80px 1fr 110px 1fr 150px';
const PROJECT_COLS_AX = '80px 120px 1fr 1fr 150px 140px';
const HEADER_H = 37;
const ROW_H = 48;

type RowAction = { label: string; onClick: () => void };

interface DropdownCustomer {
  id: string;
  customerNumber: string;
  name: string;
  category?: string;
}

// AX shows customer categories as numeric codes, not names — mocked per category.
const AX_CATEGORY_CODES: Record<string, string> = {
  Forbrukersalg: '1',
  Byggmestre: '221',
  Elektrikere: '234',
  Malere: '235',
  Rørleggere: '236',
  Tømrere: '237',
};

function CustomerDropdownTable({ rect, modalRight, rows, hoveredIdx, onHover, onSelect, topSlot, panelRef, awaitingInput, suggestSpecificNumber, emptyText, bsTable = false, axColumns = false, rowAction }: {
  rect: DOMRect | null;
  modalRight: number | null;
  rows: DropdownCustomer[];
  hoveredIdx: number | null;
  onHover: (i: number | null) => void;
  onSelect: (r: DropdownCustomer) => void;
  topSlot?: React.ReactNode;
  panelRef?: React.Ref<HTMLDivElement>;
  awaitingInput?: boolean;
  suggestSpecificNumber?: boolean;
  /** Overrides the empty-state text (Prototype D on AX). */
  emptyText?: string;
  /** BrandSync table styling: semantic table, fixed header, dividers, hover row (Settings → BrandSync, ERP AX). */
  bsTable?: boolean;
  /** AX column content and structure in the plain list styling (Prototypes A and B). */
  axColumns?: boolean;
  /** Fetch/Sync button in the last column of the result row (Prototype B on AX). */
  rowAction?: RowAction;
}) {
  const { t } = useLanguage();
  // Nothing renders until the user has typed — not even the topSlot, since the
  // specific-number toggle only becomes relevant once a real search came back
  // empty. After that, a topSlot keeps the panel alive through an empty result
  // set, which is exactly when the user needs that toggle.
  if (!rect || (rows.length === 0 && (awaitingInput || !topSlot))) return null;
  const dropWidth = (modalRight != null ? modalRight - 20 : rect.right) - rect.left;

  return (
    <div ref={panelRef} style={{
      position: 'fixed',
      top: rect.bottom + 2,
      left: rect.left,
      width: dropWidth,
      maxHeight: HEADER_H + ROW_H * 6.5 + (topSlot ? 56 : 0),
      zIndex: 2147483647,
      background: 'var(--card)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-sm)',
      boxShadow: '0 2px 8px rgba(107,107,114,0.10), 0 8px 24px rgba(107,107,114,0.16)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      fontFamily: "'Montserrat', sans-serif",
    }}>
      {topSlot && (
        <div style={{ flexShrink: 0, borderBottom: rows.length === 0 ? 'none' : '1px solid var(--border)' }}>
          {topSlot}
        </div>
      )}
      {rows.length === 0 ? (
        <div style={{ padding: emptyText ? '4px 28px 16px' : '4px 14px 16px', fontSize: 'var(--text-base)', color: 'var(--muted-foreground)' }}>
          {emptyText ?? t(suggestSpecificNumber ? 'noCustomersFoundTrySpecific' : 'noCustomersFound')}
        </div>
      ) : bsTable ? (
      /* BrandSync Table: real <table>, header fixed while rows scroll, dividers
         between rows, whole-row hover shade, muted uppercase header. Font is
         deliberately left to the surrounding styles. */
      <div style={{ overflowY: 'auto', flex: 1 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: 90 }} /><col /><col style={{ width: 110 }} /><col /><col style={{ width: 150 }} />
          {rowAction && <col style={{ width: 170 }} />}
          </colgroup>
          <caption style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{t('customer')}</caption>
          <thead>
            <tr>
              {[t('tableHeaderNumber'), t('tableHeaderName'), t('tableHeaderCategory'), t('tableHeaderAddress'), t('tableHeaderPostalCodeCity')].map(h => (
                <th key={h} scope="col" style={{ position: 'sticky', top: 0, zIndex: 1, height: HEADER_H, padding: '0 12px', textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 700, fontSize: 'var(--text-sm)', color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.5px', background: 'var(--card)', borderBottom: '1px solid var(--border)' }}>{h}</th>
              ))}
              {rowAction && <th scope="col" style={{ position: 'sticky', top: 0, zIndex: 1, height: HEADER_H, background: 'var(--card)', borderBottom: '1px solid var(--border)' }} />}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr
                key={r.id}
                onMouseEnter={() => onHover(i)}
                onMouseLeave={() => onHover(null)}
                onMouseDown={(e) => { e.preventDefault(); onSelect(r); }}
                style={{ height: 'auto', minHeight: ROW_H, cursor: 'pointer', background: hoveredIdx === i ? 'var(--accent)' : 'var(--card)', transition: 'background 0.07s' }}
              >
                {[r.customerNumber, r.name, AX_CATEGORY_CODES[r.category || ''] ?? r.category ?? '', r.street || '', `${r.postalCode || ''} ${(r.city || '').toUpperCase()}`.trim()].map((val, ci) => {
                  const wraps = ci === 1 || ci === 3 || ci === 4;
                  return (
                    <td key={ci} style={{ padding: wraps ? '8px 12px' : '0 12px', textAlign: 'left', fontSize: 'var(--text-base)', color: 'var(--foreground)', lineHeight: 1.38, overflow: 'hidden', textOverflow: wraps ? 'clip' : 'ellipsis', whiteSpace: wraps ? 'normal' : 'nowrap', wordBreak: wraps ? 'break-word' : undefined, borderTop: i === 0 ? 'none' : '1px solid var(--border)' }}>{val}</td>
                  );
                })}
                {rowAction && <td style={{ padding: '0 12px', textAlign: 'right', borderTop: i === 0 ? 'none' : '1px solid var(--border)' }}><RowActionButton label={rowAction.label} onClick={rowAction.onClick} /></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      ) : (
      <>
      <div style={{ display: 'grid', gridTemplateColumns: (axColumns ? CUSTOMER_COLS_AX : CUSTOMER_COLS) + (rowAction ? ' 170px' : ''), padding: '0 12px', height: HEADER_H, overflowY: 'hidden', alignItems: 'center', flexShrink: 0, borderBottom: '1px solid var(--border)', background: 'var(--card)' }}>
        {(axColumns
          ? [t('tableHeaderNumber'), t('tableHeaderName'), t('tableHeaderCategory'), t('tableHeaderAddress'), t('tableHeaderPostalCodeCity')]
          : [t('tableHeaderNumber'), t('tableHeaderName'), t('tableHeaderCategory'), t('tableHeaderAddress'), t('tableHeaderPostalCodeCity')]
        ).map(h => (
          <span key={h} style={{ textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', paddingRight: 8, fontWeight: 700, fontSize: 'var(--text-sm)', color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{h}</span>
        ))}
        {rowAction && <span />}
      </div>
      <div style={{ overflowY: 'auto', flex: 1 }}>
        {rows.map((r, i) => (
          <div
            key={r.id}
            style={{
              display: 'grid',
              gridTemplateColumns: (axColumns ? CUSTOMER_COLS_AX : CUSTOMER_COLS) + (rowAction ? ' 170px' : ''),
              padding: '8px 12px',
              minHeight: ROW_H,
              alignItems: 'center',
              borderTop: i === 0 ? 'none' : '1px solid var(--border)',
              background: hoveredIdx === i ? 'color-mix(in srgb, var(--primary) 8%, transparent)' : 'var(--card)',
              cursor: 'pointer',
              transition: 'background 0.07s',
            }}
            onMouseEnter={() => onHover(i)}
            onMouseLeave={() => onHover(null)}
            onMouseDown={(e) => { e.preventDefault(); onSelect(r); }}
          >
            {(axColumns
              ? [r.customerNumber, r.name, AX_CATEGORY_CODES[r.category || ''] ?? r.category ?? '', r.street || '', `${r.postalCode || ''} ${(r.city || '').toUpperCase()}`.trim()]
              : [r.customerNumber, r.name, AX_CATEGORY_CODES[r.category || ''] ?? r.category ?? '', r.street || '', `${r.postalCode || ''} ${(r.city || '').toUpperCase()}`.trim()]
            ).map((val, ci) => {
              const wraps = ci === 1 || ci === 3 || ci === 4;
              return (
                <span key={ci} style={{ textAlign: 'left', fontSize: 'var(--text-base)', color: 'var(--foreground)', lineHeight: 1.38, overflow: 'hidden', textOverflow: wraps ? 'clip' : 'ellipsis', whiteSpace: wraps ? 'normal' : 'nowrap', wordBreak: wraps ? 'break-word' : undefined, paddingRight: 8 }}>{val}</span>
              );
            })}
            {rowAction && <span style={{ display: 'flex', justifyContent: 'flex-end' }}><RowActionButton label={rowAction.label} onClick={rowAction.onClick} /></span>}
          </div>
        ))}
      </div>
      </>
      )}
    </div>
  );
}

// ─── Project Dropdown Table ───────────────────────────────────────────────────

function ProjectDropdownTable({ rect, modalRight, rows, hoveredIdx, onHover, onSelect, topSlot, panelRef, suggestSpecificNumber, emptyText, bsTable = false, axColumns = false, rowAction }: {
  rect: DOMRect | null;
  modalRight: number | null;
  rows: Project[];
  hoveredIdx: number | null;
  onHover: (i: number | null) => void;
  onSelect: (r: Project) => void;
  topSlot?: React.ReactNode;
  panelRef?: React.Ref<HTMLDivElement>;
  suggestSpecificNumber?: boolean;
  /** Overrides the empty-state text (Prototype D on AX). */
  emptyText?: string;
  /** BrandSync table styling, same as the customer list (Settings → BrandSync, ERP AX). */
  bsTable?: boolean;
  /** AX column content and structure in the plain list styling (Prototypes A and B). */
  axColumns?: boolean;
  /** Fetch/Sync button in the last column of the result row (Prototype B on AX). */
  rowAction?: RowAction;
}) {
  const { t } = useLanguage();
  // The toggle keeps the panel open through an empty result so it can be switched back.
  if (!rect || (rows.length === 0 && !topSlot)) return null;
  const dropWidth = (modalRight != null ? modalRight - 20 : rect.right) - rect.left;

  return (
    <div ref={panelRef} style={{
      position: 'fixed',
      top: rect.bottom + 2,
      left: rect.left,
      width: dropWidth,
      maxHeight: HEADER_H + ROW_H * 6.5 + (topSlot ? 56 : 0),
      zIndex: 2147483647,
      background: 'var(--card)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-sm)',
      boxShadow: '0 2px 8px rgba(107,107,114,0.10), 0 8px 24px rgba(107,107,114,0.16)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      fontFamily: "'Montserrat', sans-serif",
    }}>
      {topSlot && (
        <div style={{ flexShrink: 0, borderBottom: rows.length === 0 ? 'none' : '1px solid var(--border)' }}>
          {topSlot}
        </div>
      )}
      {rows.length === 0 ? (
        (suggestSpecificNumber || emptyText) && (
          <div style={{ padding: emptyText ? '4px 28px 16px' : '4px 14px 16px', fontSize: 'var(--text-base)', color: 'var(--muted-foreground)' }}>
            {emptyText ?? t('noProjectsFoundTrySpecific')}
          </div>
        )
      ) : bsTable ? (
      <div style={{ overflowY: 'auto', flex: 1 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: 80 }} /><col style={{ width: 120 }} /><col /><col /><col style={{ width: 150 }} /><col style={{ width: 140 }} />
          {rowAction && <col style={{ width: 170 }} />}
          </colgroup>
          <caption style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{t('project')}</caption>
          <thead>
            <tr>
              {[t('tableHeaderNumber'), t('tableHeaderExtNumber'), t('tableHeaderName'), t('tableHeaderAddress'), t('tableHeaderPostalCodeCity'), t('expirationDate')].map(h => (
                <th key={h} scope="col" style={{ position: 'sticky', top: 0, zIndex: 1, height: HEADER_H, padding: '0 12px', textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 700, fontSize: 'var(--text-sm)', color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.5px', background: 'var(--card)', borderBottom: '1px solid var(--border)' }}>{h}</th>
              ))}
              {rowAction && <th scope="col" style={{ position: 'sticky', top: 0, zIndex: 1, height: HEADER_H, background: 'var(--card)', borderBottom: '1px solid var(--border)' }} />}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr
                key={r.id}
                onMouseEnter={() => onHover(i)}
                onMouseLeave={() => onHover(null)}
                onMouseDown={(e) => { e.preventDefault(); onSelect(r); }}
                style={{ height: ROW_H, cursor: 'pointer', background: hoveredIdx === i ? 'var(--accent)' : 'var(--card)', transition: 'background 0.07s' }}
              >
                {[r.nr, r.ekstNr, r.navn.toUpperCase(), r.adresse, (r.postnr || r.sted ? `${r.postnr}, ${r.sted.toUpperCase()}` : ''), r.utlopsdato.replace(/\./g, '/')].map((val, ci) => (
                  <td key={ci} style={{ padding: '0 12px', textAlign: 'left', fontSize: 'var(--text-base)', color: ci === 5 && isExpired(r.utlopsdato) ? 'var(--destructive)' : 'var(--foreground)', lineHeight: 1.38, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', borderTop: i === 0 ? 'none' : '1px solid var(--border)' }}>{val}</td>
                ))}
                {rowAction && <td style={{ padding: '0 12px', textAlign: 'right', borderTop: i === 0 ? 'none' : '1px solid var(--border)' }}><RowActionButton label={rowAction.label} onClick={rowAction.onClick} /></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      ) : (
      <>
      <div style={{ display: 'grid', gridTemplateColumns: (axColumns ? PROJECT_COLS_AX : PROJECT_COLS) + (rowAction ? ' 170px' : ''), padding: '0 12px', height: HEADER_H, overflowY: 'hidden', scrollbarGutter: 'stable', alignItems: 'center', flexShrink: 0, borderBottom: '1px solid var(--border)', background: 'var(--card)' }}>
        {(axColumns
          ? [t('tableHeaderNumber'), t('tableHeaderExtNumber'), t('tableHeaderName'), t('tableHeaderAddress'), t('tableHeaderPostalCodeCity'), t('expirationDate')]
          : [t('tableHeaderNumber'), t('tableHeaderName'), t('tableHeaderCategory'), t('tableHeaderAddress'), t('tableHeaderPostalCodeCity')]
        ).map(h => (
          <span key={h} style={{ textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', paddingRight: 8, fontWeight: 700, fontSize: 'var(--text-sm)', color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{h}</span>
        ))}
        {rowAction && <span />}
      </div>
      <div style={{ overflowY: 'auto', scrollbarGutter: 'stable', flex: 1 }}>
        {rows.map((r, i) => (
          <div
            key={r.id}
            style={{
              display: 'grid',
              gridTemplateColumns: (axColumns ? PROJECT_COLS_AX : PROJECT_COLS) + (rowAction ? ' 170px' : ''),
              padding: '0 12px',
              height: ROW_H,
              alignItems: 'center',
              borderTop: i === 0 ? 'none' : '1px solid var(--border)',
              background: hoveredIdx === i ? 'color-mix(in srgb, var(--primary) 8%, transparent)' : 'var(--card)',
              cursor: 'pointer',
              transition: 'background 0.07s',
            }}
            onMouseEnter={() => onHover(i)}
            onMouseLeave={() => onHover(null)}
            onMouseDown={(e) => { e.preventDefault(); onSelect(r); }}
          >
            {(axColumns
              ? [r.nr, r.ekstNr, r.navn.toUpperCase(), r.adresse, (r.postnr || r.sted ? `${r.postnr}, ${r.sted.toUpperCase()}` : ''), r.utlopsdato.replace(/\./g, '/')]
              : [r.nr, r.navn, AX_CATEGORY_CODES[r.kategori] ?? r.kategori, r.adresse, (r.postnr || r.sted ? `${r.postnr}, ${r.sted.toUpperCase()}` : '')]
            ).map((val, ci) => (
              <span key={ci} style={{ textAlign: 'left', fontSize: 'var(--text-base)', color: axColumns && ci === 5 && isExpired(r.utlopsdato) ? 'var(--destructive)' : 'var(--foreground)', lineHeight: 1.38, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: 8 }}>{val}</span>
            ))}
            {rowAction && <span style={{ display: 'flex', justifyContent: 'flex-end' }}><RowActionButton label={rowAction.label} onClick={rowAction.onClick} /></span>}
          </div>
        ))}
      </div>
      </>
      )}
    </div>
  );
}

// ─── Contact Select List ────────────────────────────���─────────────────────────

function ContactSelectList({ anchorRef, open, selected, onSelect, onClose }: {
  anchorRef: React.RefObject<HTMLElement | null>;
  open: boolean;
  selected: string;
  onSelect: (name: string) => void;
  onClose: () => void;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const update = useCallback(() => {
    if (anchorRef.current) setRect(anchorRef.current.getBoundingClientRect());
  }, [anchorRef]);

  useEffect(() => {
    if (!open) { setRect(null); return; }
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [open, update]);

  if (!open || !rect) return null;

  return (
    <div style={{
      position: 'fixed',
      top: rect.bottom + 2,
      left: rect.left,
      width: rect.width,
      zIndex: 2147483647,
      background: 'var(--card)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-sm)',
      boxShadow: '0 2px 8px rgba(107,107,114,0.10), 0 12px 28px rgba(107,107,114,0.18)',
      overflow: 'hidden',
      fontFamily: "'Montserrat', sans-serif",
    }}>
      <div style={{ overflowY: 'auto', maxHeight: ROW_H * 5 }}>
        {MOCK_CONTACTS.map((c, i) => {
          const isSelected = selected === c.navn;
          return (
            <div
              key={c.id}
              style={{
                padding: '0 12px',
                height: ROW_H,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                borderTop: i === 0 ? 'none' : '1px solid var(--border)',
                background: hovered === i ? 'color-mix(in srgb, var(--primary) 8%, transparent)' : isSelected ? 'color-mix(in srgb, var(--primary) 5%, transparent)' : 'var(--card)',
                cursor: 'pointer',
                transition: 'background 0.07s',
              }}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              onMouseDown={(e) => { e.preventDefault(); onSelect(c.navn); onClose(); }}
            >
              <span style={{ flex: 1, fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-base)', color: 'var(--foreground)', lineHeight: 1.75, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {c.navn}
              </span>
              {isSelected && (
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M2.5 7L5.5 10L11.5 4" stroke="var(--primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── InfoCard (side panel) ────────────────────────────────────────────────────

/** Local aliases so callers keep the shape they already build. */
type CardRowData = EgListRow;
type CardSection = EgListSection;

/**
 * Mock-only ERP notices above the Kunde card: none, blue only, red only or
 * both. Spread across customers from the customer number so each customer
 * always shows the same combination, and every combination is easy to find.
 */
function customerNoticeKinds(customerNumber: string): { info: boolean; error: boolean } {
  // FNV-1a hash, so neighbouring customer numbers land on unrelated combinations
  let h = 2166136261;
  for (const ch of customerNumber) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const kind = (h >>> 7) % 4; // 0 none · 1 info · 2 error · 3 both
  return { info: kind === 1 || kind === 3, error: kind === 2 || kind === 3 };
}

function CustomerNotices({ customer }: { customer: Customer }) {
  const { t } = useLanguage();
  const { info, error } = customerNoticeKinds(customer.customerNumber);
  const box = (tone: 'info' | 'error', text: string) => (
    <div style={{
      background: `color-mix(in srgb, var(${tone === 'info' ? '--primary' : '--destructive'}) 6%, var(--card))`,
      border: `1px solid var(${tone === 'info' ? '--primary' : '--destructive'})`,
      borderRadius: 'var(--radius-sm)',
      padding: 15,
    }}>
      <p style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-base)', color: 'var(--foreground)', lineHeight: 1.75, margin: 0 }}>{text}</p>
    </div>
  );
  return (
    <>
      {info && box('info', t('customerNoticeCashOnly'))}
      {error && box('error', t('customerNoticeNoPackingSlip'))}
    </>
  );
}

/**
 * An `EgList` card plus the expand/collapse toggle that reveals a second
 * `EgList` holding the grouped detail sections.
 */
function InfoCard({ title, rows, expandLabel, collapseLabel, expandedCard }: {
  title: string;
  rows: CardRowData[];
  expandLabel: string;
  collapseLabel: string;
  expandedCard: CardSection[] | null;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, width: '100%', fontFamily: "'Montserrat', sans-serif" }}>
      <EgList title={title} rows={rows} />

      <button
        onClick={() => setExpanded(v => !v)}
        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', gap: 5, alignSelf: 'flex-end', fontFamily: "'Montserrat', sans-serif" }}
      >
        <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.3px', lineHeight: 1.75, whiteSpace: 'nowrap' }}>
          {expanded ? collapseLabel : expandLabel}
        </span>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" style={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.18s ease-in-out', flexShrink: 0 }}>
          <path d="M2 4L6 8L10 4" stroke="var(--primary)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {expanded && expandedCard && <EgList sections={expandedCard} />}
    </div>
  );
}

/** Red triangle + label shown in a credit card footer when the limit is passed. */
function OverLimitLabel({ label }: { label: string }) {
  return (
    <span style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 600, fontSize: 'var(--text-xs)', color: 'var(--destructive)', lineHeight: 1.75 }}>
      {label}
    </span>
  );
}

function OverLimitWarning({ label }: { label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ flexShrink: 0 }}>
        <path d="M7 1.5L13 12.5H1L7 1.5Z" stroke="var(--destructive)" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M7 5.5V8.5" stroke="var(--destructive)" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="7" cy="10.4" r="0.75" fill="var(--destructive)" />
      </svg>
      <span style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 600, fontSize: 'var(--text-xs)', color: 'var(--destructive)', lineHeight: 1.5 }}>
        {label}
      </span>
    </div>
  );
}

// ─── Shared field components ──────────────────────────────────────────────────

function FieldLabel({ children, scanned = false }: { children: React.ReactNode; scanned?: boolean }) {
  const { t } = useLanguage();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
      <span style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700, fontSize: 'var(--text-base)', color: 'var(--card-foreground)', lineHeight: 1.75 }}>
        {children}
      </span>
      {scanned && (
        <span style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 3,
          background: 'color-mix(in srgb, var(--primary) 12%, var(--card))',
          border: '1px solid color-mix(in srgb, var(--primary) 25%, transparent)',
          borderRadius: 20,
          padding: '0px 6px',
          fontFamily: "'Montserrat', sans-serif",
          fontWeight: 600,
          fontSize: '10px',
          color: 'var(--primary)',
          lineHeight: 1.6,
          whiteSpace: 'nowrap',
        }}>
          {/* tiny barcode icon */}
          <svg width="9" height="9" viewBox="0 0 9 9" fill="none">
            <rect x="0" y="1" width="1" height="7" fill="var(--primary)" />
            <rect x="2" y="1" width="0.5" height="7" fill="var(--primary)" />
            <rect x="3.5" y="1" width="1" height="7" fill="var(--primary)" />
            <rect x="5.5" y="1" width="0.5" height="7" fill="var(--primary)" />
            <rect x="7" y="1" width="1" height="7" fill="var(--primary)" />
            <rect x="8.5" y="1" width="0.5" height="7" fill="var(--primary)" />
          </svg>
          {t('scannedFieldLabel')}
        </span>
      )}
    </div>
  );
}

function InputBox({ focused, children, style = {} }: { focused: boolean; children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{
      background: 'var(--card)',
      border: focused ? '2px solid var(--primary)' : '1px solid var(--border)',
      borderRadius: 'var(--radius)',
      height: 48,
      display: 'flex',
      alignItems: 'center',
      padding: focused ? '0 13px' : '0 14px',
      gap: 10,
      cursor: 'text',
      transition: 'border 0.1s',
      ...style,
    }}>
      {children}
    </div>
  );
}

const baseInputStyle: React.CSSProperties = {
  flex: 1,
  border: 'none',
  outline: 'none',
  fontFamily: "'Montserrat', sans-serif",
  fontSize: 'var(--text-base)',
  background: 'transparent',
  lineHeight: 1.75,
};

// ─── Plus button (shared) ─────────────────────────────────────────────────────

function PlusBtn({ onClick, title, disabled }: { onClick: () => void; title: string; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={title}
      disabled={disabled}
      style={{
        background: 'var(--card)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius)',
        width: 48,
        height: 48,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        flexShrink: 0,
        transition: 'background 0.1s',
      }}
    >
      <Plus size={20} style={{ color: 'var(--card-foreground)' }} />
    </button>
  );
}

function ContactPersonPlusBtn({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  const { t } = useLanguage();
  return <PlusBtn onClick={onClick} title={t('createNewContactPerson')} disabled={disabled} />;
}

// ─── Main Modal ───────────────────────────────────────────────────────────────

export function CustomerSelectionModal({
  onClose,
  onConfirm,
  isPriceCheckMode = false,
  scannedCardData,
  onCardDataProcessed,
  vipCard = null,
  vipCardPending = false,
  saleTotal = 0,
  onVipRemoved,
  onVipAcknowledged,
  blockedOverridable = true,
  stackedDeliveryAddress = false,
  onCardScanPanelChange,
  initialCustomer = null,
  initialProject = null,
  initialReference = '',
}: CustomerSelectionModalProps) {
  const { t } = useLanguage();
  const { switchUserFlow, erpScenario, allowCreateProject, allowCreateContactPerson, showExpiredProjectsToggle, scanCustomerCard, customerSearchConcept, brandSyncEnabled } = useSettings();
  const isAspect4 = erpScenario === 'Aspect4' || erpScenario === 'Aspect4 DK';
  // The customer toggle is an Aspect4 concept, also applied to AX in Prototypes A, B and C.
  const hasSpecificNumber = isAspect4 || erpScenario === 'AX';
  // The project toggle is AX only (Prototypes A, B and C), not Aspect4.
  const hasSpecificProject = erpScenario === 'AX';
  // Prototype C on AX words the toggles as "Sync" instead of "Specific number".
  const syncWording = erpScenario === 'AX' && switchUserFlow === 'C';
  // Aspect4 words the customer toggle as an action: Prototype C and A on Aspect4 DK. AX always says "Get customer".
  // Prototype D: the "Get … with specific number" buttons only look up numbers. Letters or words in the
  // field give no hit, so explain why in a toast instead of switching mode.
  const specificLookupBlocked = (query: string, messageKey: 'specificCustomerNumberOnly' | 'specificProjectNumberOnly') => {
    if (!isFlowD(switchUserFlow) || !/\D/.test(query.trim())) return false;
    posToast.warning(t(messageKey));
    return true;
  };
  // Prototype D on AX: AX and the local POS only talk through the replicator, so new or edited
  // customers/projects are invisible locally. The button is a force sync from AX.
  const axSync = isFlowD(switchUserFlow) && erpScenario === 'AX';
  // Returns true when the sync found the exact number. Partial or unknown numbers give no hit.
  const notifySynced = (kind: 'customer' | 'project', query: string): boolean => {
    const q = query.trim();
    const numbers = kind === 'customer'
      ? [...mockCustomers, ...erpOnlyCustomers].map(c => c.customerNumber)
      : [...mockProjects, ...erpOnlyProjects].map(p => p.nr);
    if (numbers.includes(q)) {
      posToast.success(t(kind === 'customer' ? 'customerSyncedFromAx' : 'projectSyncedFromAx').replace('{number}', q));
      return true;
    }
    const partial = q === '' || numbers.some(n => n.startsWith(q));
    posToast[partial ? 'warning' : 'error'](
      partial ? t('syncNeedsFullNumber') : t(kind === 'customer' ? 'customerNotFoundInAx' : 'projectNotFoundInAx').replace('{number}', q),
    );
    return false;
  };
  // Prototype D: the modal puts focus in the customer field on open. That automatic focus must not
  // open the dropdown; it opens once the user types (or focuses the field themselves).
  const openedAt = useRef(Date.now());
  const isAutoFocus = () => isFlowD(switchUserFlow) && Date.now() - openedAt.current < 500;
  // The AX sync button stays disabled until the search is either a single hit, or no hit for a digits-only query.
  const canSync = (hits: number, query: string) => hits === 1 || (hits === 0 && /^\d+$/.test(query.trim()));
  // One hit in the list: the button fakes a force sync from AX. Green toast, list and selection stay as they are.
  const fakeForceSync = (kind: 'customer' | 'project', hits: { length: number }, number: string | undefined): boolean => {
    if (!axSync || hits.length !== 1 || !number) return false;
    posToast.success(t(kind === 'customer' ? 'customerSyncedFromAx' : 'projectSyncedFromAx').replace('{number}', number));
    return true;
  };
  const customerToggleLabel = isFlowD(switchUserFlow)
    ? t(axSync ? 'syncCustomerFromAx' : 'getCustomerWithSpecificNumber')
    : isAspect4 && switchUserFlow === 'C'
    ? t('getCustomerWithSpecificNumber')
    : (erpScenario === 'Aspect4 DK' && isFlowA(switchUserFlow)) || erpScenario === 'AX'
      ? t('getCustomer')
      : undefined;
  // Prototype B on AX: same fetch/sync concept, but the button sits in the result row's last column.
  const rowSync = erpScenario === 'AX' && switchUserFlow === 'B';
  // "Specific customer number" — look the customer up in the external ERP
  // instead of the local register. erpFetched only matters for concept B,
  // where the lookup waits for an explicit "Get customer" press.
  const [specificNumberOn, setSpecificNumberOn] = useState(false);
  const [erpFetched, setErpFetched] = useState(false);
  const [specificProjectOn, setSpecificProjectOn] = useState(false);

  type TabKey = 'generelt' | 'leveringsadresse' | 'oioInformation' | 'vipKort';
  const [activeTab, setActiveTab] = useState<TabKey>(vipCard ? 'vipKort' : 'generelt');

  // Customer / Project search + selection
  // Prefer the full mock record (it carries the detail-card fields); fall back
  // to what the sale holds, e.g. a project created in this modal earlier.
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(() =>
    initialCustomer
      ? [...mockCustomers, ...erpOnlyCustomers].find(c => c.id === initialCustomer.id) ?? (initialCustomer as Customer)
      : null
  );
  const [selectedProject, setSelectedProject] = useState<Project | null>(() =>
    initialProject
      ? mockProjects.find(p => p.id === initialProject.id) ?? (initialProject as Project)
      : null
  );
  const [customerSearch, setCustomerSearch] = useState(() =>
    selectedCustomer ? `${selectedCustomer.name} (${selectedCustomer.customerNumber})` : ''
  );
  const [projectSearch, setProjectSearch] = useState(() => selectedProject?.navn ?? '');

  // Dropdown open states
  const [customerOpen, setCustomerOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);

  // Dropdown hover states
  const [hoveredCustomer, setHoveredCustomer] = useState<number | null>(null);
  const [hoveredProject, setHoveredProject] = useState<number | null>(null);

  // Refs for floating dropdowns and auto-focus
  const customerSearchInputRef = useRef<HTMLInputElement>(null);
  // The dropdown closes 150ms after the input blurs. Interacting with controls
  // *inside* the dropdown must be able to cancel that, or the panel vanishes
  // mid-click.
  const customerBlurTimer = useRef<number | null>(null);
  const cancelCustomerClose = () => {
    if (customerBlurTimer.current !== null) {
      clearTimeout(customerBlurTimer.current);
      customerBlurTimer.current = null;
    }
  };
  const customerAnchorRef = useRef<HTMLDivElement>(null);
  // The customer dropdown is rendered outside the anchor (fixed position), so
  // the outside-click handler below needs an explicit reference to it —
  // otherwise clicking anything inside it, such as the specific-number toggle,
  // counts as "outside" and closes the panel.
  const customerDropdownRef = useRef<HTMLDivElement>(null);
  const projectAnchorRef = useRef<HTMLDivElement>(null);
  // Same fixes as the customer dropdown, for the toggle inside the project list.
  const projectDropdownRef = useRef<HTMLDivElement>(null);
  const projectSearchInputRef = useRef<HTMLInputElement>(null);
  const projectBlurTimer = useRef<number | null>(null);
  const cancelProjectClose = () => {
    if (projectBlurTimer.current !== null) {
      clearTimeout(projectBlurTimer.current);
      projectBlurTimer.current = null;
    }
  };
  const contactAnchorRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const scanPanelInputRef = useRef<HTMLInputElement>(null);

  // Auto-focus customer search input on mount — not when reopening with a
  // customer already chosen, or the focus would pop the dropdown open over it.
  useEffect(() => {
    if (customerSearchInputRef.current && !initialCustomer) {
      customerSearchInputRef.current.focus();
    }
  }, []);

  // Anchor rects for floating dropdowns
  const customerRect = useAnchorRect(customerAnchorRef, customerOpen);
  const projectRect = useAnchorRect(projectAnchorRef, projectOpen);
  const modalRect = useAnchorRect(modalRef, customerOpen || projectOpen);

  // General fields
  const [customerReference, setCustomerReference] = useState(initialReference);
  const [contactPerson, setContactPerson] = useState('');
  const [requisitionNumber, setRequisitionNumber] = useState('');

  // Trygg2000-specific fields
  const [contactPersonReference, setContactPersonReference] = useState('');
  const [idControlName, setIdControlName] = useState('');
  const [projectReference, setProjectReference] = useState('');

  // Delivery address fields
  const [deliveryName, setDeliveryName] = useState('');
  const [deliveryAddress1, setDeliveryAddress1] = useState('');
  const [deliveryAddress2, setDeliveryAddress2] = useState('');
  /** Third VIP delivery-address line — Prototype A only. */
  const [deliveryAddress3, setDeliveryAddress3] = useState('');
  const [deliveryPhone, setDeliveryPhone] = useState('');
  const [deliveryEmail, setDeliveryEmail] = useState('');
  const [deliveryPostalCode, setDeliveryPostalCode] = useState('');
  const [deliveryCity, setDeliveryCity] = useState('');

  // OIO Information fields (Aspect4 DK)
  const [oioEan, setOioEan] = useState('');
  const [oioReference, setOioReference] = useState('');
  const [oioAccounting, setOioAccounting] = useState('');
  const [oioCustomerReference, setOioCustomerReference] = useState('');
  const [oioRequisition, setOioRequisition] = useState('');
  const [oioContactPersonReference, setOioContactPersonReference] = useState('');
  const [oioContactPerson, setOioContactPerson] = useState('');
  const [oioProjectReference, setOioProjectReference] = useState('');

  // Sub-modal states
  const [showCreateProjectModal, setShowCreateProjectModal] = useState(false);
  const [showCreateContactPersonModal, setShowCreateContactPersonModal] = useState(false);

  // Scan panel state
  const [scanPanelOpen, setScanPanelOpen] = useState(false);
  const [cardScanInput, setCardScanInput] = useState('');
  const [scanHasResult, setScanHasResult] = useState(false);
  const [scanInputFocused, setScanInputFocused] = useState(false);

  // Fake scan handler — populates all form fields with random mock data
  const handleFakeScan = useCallback(() => {
    playBarcodeBeep();
    const randCust    = mockCustomers[Math.floor(Math.random() * mockCustomers.length)];
    const randContact = MOCK_CONTACTS[Math.floor(Math.random() * MOCK_CONTACTS.length)];
    const randProject = mockProjects[Math.floor(Math.random() * mockProjects.length)];
    const randReq     = `REK-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
    setSelectedCustomer(randCust);
    setCustomerSearch(`${randCust.name} (${randCust.customerNumber})`);
    setContactPerson(randContact.navn);
    setSelectedProject(randProject);
    setProjectSearch(randProject.navn);
    setRequisitionNumber(randReq);
    setCustomerOpen(false);
    onCardDataProcessed?.();
  }, [onCardDataProcessed]);

  const closeScanPanel = useCallback(() => {
    setScanPanelOpen(false);
    setCardScanInput('');
    setScanHasResult(false);
  }, []);

  const handleScanSearch = useCallback(() => {
    const query = cardScanInput.trim().toLowerCase();
    if (!query) {
      handleFakeScan();
      closeScanPanel();
    } else {
      const randomCustomer = mockCustomers[Math.floor(Math.random() * mockCustomers.length)];
      setSelectedCustomer(randomCustomer);
      setCustomerSearch(`${randomCustomer.name} (${randomCustomer.customerNumber})`);
      playBarcodeBeep();
      setScanHasResult(true);
    }
  }, [cardScanInput, handleFakeScan, closeScanPanel]);

  // Auto-focus scan panel input when it opens
  useEffect(() => {
    if (scanPanelOpen && scanPanelInputRef.current) {
      scanPanelInputRef.current.focus();
    }
  }, [scanPanelOpen]);

  // Tell the shell whether card-search mode is active — Prototype C's fake VIP
  // scan is only allowed from here. Closing the modal always clears it.
  useEffect(() => {
    onCardScanPanelChange?.(scanPanelOpen);
  }, [scanPanelOpen, onCardScanPanelChange]);

  useEffect(() => () => onCardScanPanelChange?.(false), [onCardScanPanelChange]);

  // A landed VIP card takes over the modal (VIP Kort tab), so the scan panel
  // steps aside once the scan has been read.
  useEffect(() => {
    if (vipCard && scanPanelOpen) closeScanPanel();
  }, [vipCard, scanPanelOpen, closeScanPanel]);

  // ─── Filtering ──────────────────────────────────────────────────────────────

  // The customer list only appears once at least one character has been typed —
  // an empty query is "not searched yet", not "everything".
  const customerQuery = customerSearch.trim();

  const matchesSearch = (list: Customer[]) => list.filter(c =>
    c.name.toLowerCase().includes(customerQuery.toLowerCase()) ||
    c.customerNumber.includes(customerQuery)
  );

  const specificMode = hasSpecificNumber && specificNumberOn;

  // Concept A fetches as soon as the toggle is on; concept B waits for an
  // explicit "Get customer" press.
  const erpLookupReady =
    specificMode &&
    customerQuery !== '' &&
    (customerSearchConcept === 'A' || erpFetched);

  // Prototype D on AX: re-entering a field that holds a selection lists that selection as the hit,
  // instead of searching for the "Name (123)" display text and finding nothing.
  const customerIsSelected = axSync && !!selectedCustomer && customerQuery === `${selectedCustomer.name} (${selectedCustomer.customerNumber})`;
  const filteredCustomers = customerIsSelected
    ? [selectedCustomer as Customer]
    : customerQuery === ''
    ? (axSync ? mockCustomers : [])
    : specificMode
      ? (erpLookupReady
          ? (axSync ? [...erpOnlyCustomers, ...mockCustomers].filter(c => c.customerNumber === customerQuery.trim()) : matchesSearch(erpOnlyCustomers))
          : [])
      : matchesSearch(mockCustomers);

  // Same toggle for projects: look up in the external ERP, fetched as you type.
  const projectSpecificMode = hasSpecificProject && specificProjectOn;
  const [includeExpired, setIncludeExpired] = useState(false);
  const localProjects = showExpiredProjectsToggle && includeExpired
    ? [...mockProjects.filter(p => isExpired(p.utlopsdato)), ...mockProjects.filter(p => !isExpired(p.utlopsdato))]
    : mockProjects.filter(p => !isExpired(p.utlopsdato));
  const projectIsSelected = axSync && !!selectedProject && projectSearch === selectedProject.navn;
  const filteredProjects = projectIsSelected
    ? [selectedProject as Project]
    : projectSpecificMode
    ? (axSync ? [...erpOnlyProjects, ...mockProjects].filter(p => p.nr === projectSearch.trim()) : projectSearch ? erpOnlyProjects.filter(p => p.nr.includes(projectSearch) || p.navn.toLowerCase().includes(projectSearch.toLowerCase())) : [])
    : projectSearch
    ? localProjects.filter(p =>
        p.navn.toLowerCase().includes(projectSearch.toLowerCase()) ||
        p.nr.includes(projectSearch) ||
        p.kategori.toLowerCase().includes(projectSearch.toLowerCase()) ||
        p.adresse.toLowerCase().includes(projectSearch.toLowerCase()) ||
        p.postnr.includes(projectSearch) ||
        p.sted.toLowerCase().includes(projectSearch.toLowerCase())
      )
    : localProjects;

  // The Sync buttons only appear on a hit: the query is exactly an ERP-only number,
  // or the local search narrowed down to a single result. Hidden once synced.
  const showSyncCustomer = (syncWording || rowSync) && !specificNumberOn && customerQuery !== '' && customerQuery !== selectedCustomer?.name &&
    (filteredCustomers.length === 1 || erpOnlyCustomers.some(c => c.customerNumber === customerQuery.trim()));
  const showSyncProject = (syncWording || rowSync) && !specificProjectOn && projectSearch.trim() !== '' && projectSearch !== selectedProject?.navn &&
    (filteredProjects.length === 1 || erpOnlyProjects.some(p => p.nr === projectSearch.trim()));

  // Prototype B: a direct ERP hit with no local row gets a stand-in row so the button has a row to sit in.
  const syncCustomerRows = rowSync && showSyncCustomer && filteredCustomers.length === 0
    ? [{ id: 'erp-fetch', customerNumber: customerQuery, name: '', category: '' }]
    : filteredCustomers;
  const syncProjectRows = rowSync && showSyncProject && filteredProjects.length === 0
    ? [{ id: 'erp-fetch', nr: projectSearch.trim(), ekstNr: '', navn: '', kategori: '', adresse: '', postnr: '', sted: '', utlopsdato: '' } as Project]
    : filteredProjects;
  // AX B and C: no hit at all (nothing local, no ERP number match) offers the toggle that
  // switches the search over to the ERP, so a name like "Snorre" can still find a customer.
  // Stays visible while on so it can be switched back.
  const showSpecificFallback = (syncWording || rowSync) && customerQuery !== '' && (specificNumberOn || (!showSyncCustomer && filteredCustomers.length === 0));

  const customerRowAction = rowSync && showSyncCustomer ? {
    label: filteredCustomers.length === 0 ? t('getCustomer') : t('syncCustomer'),
    onClick: () => { setSpecificNumberOn(true); setErpFetched(true); cancelCustomerClose(); setCustomerOpen(true); customerSearchInputRef.current?.focus(); },
  } : undefined;
  const projectRowAction = rowSync && showSyncProject ? {
    label: filteredProjects.length === 0 ? t('fetchProject') : t('syncProject'),
    onClick: () => { setSpecificProjectOn(true); cancelProjectClose(); setProjectOpen(true); projectSearchInputRef.current?.focus(); },
  } : undefined;

  // ─── Handlers ───────────────────────────────────────────────────────────────

  const handleCustomerSelect = (c: Customer) => {
    setSelectedCustomer(c);
    setCustomerSearch(`${c.name} (${c.customerNumber})`);
    // Prototype D on AX: after a sync + pick, go back to normal search so a new lookup is possible.
    if (axSync) { setSpecificNumberOn(false); setErpFetched(false); }
    setCustomerOpen(false);
    setHoveredCustomer(null);
  };

  const handleProjectSelect = (p: Project) => {
    setSelectedProject(p);
    setProjectSearch(p.navn);
    if (axSync) setSpecificProjectOn(false);
    setProjectOpen(false);
    setHoveredProject(null);
  };

  const handleProjectCreated = (data: NewProjectData) => {
    const newProject: Project = {
      id: data.projectId,
      nr: data.projectId,
      ekstNr: '',
      navn: data.projectName,
      kategori: '',
      adresse: data.address,
      postnr: data.postalCode,
      sted: data.city,
      utlopsdato: '',
      address2: data.address2,
      contactPerson: data.contactPerson,
      email: data.email,
      phoneNumber: data.phoneNumber,
    };
    // Session only: the mock list is module-level, so it lives until a refresh.
    if (!mockProjects.some(p => p.id === newProject.id)) mockProjects.push(newProject);
    setSelectedProject(newProject);
    setProjectSearch(newProject.navn);
    setShowCreateProjectModal(false);
  };

  // Prototype D on AX: Contact person is mandatory. Confirm stays clickable and an orange toast explains what to fix.
  const axContactRequired = isFlowD(switchUserFlow) && erpScenario === 'AX';

  // Prototype A + Nexstep: the customer reference is mandatory and stands in for a customer.
  const referenceRequired = !isPriceCheckMode && referenceOnlyPayment(switchUserFlow, erpScenario);

  const handleConfirm = () => {
    if (referenceRequired) {
      if (customerReference.trim() === '') {
        posToast.error(t('fieldMandatoryToast').replace('{field}', t('customerReferenceRequired').replace(' *', '')));
        return;
      }
      onConfirm(selectedCustomer, selectedProject || undefined, customerReference.trim());
      return;
    }
    if (axContactRequired && selectedCustomer && contactPerson.trim() === '') {
      posToast.warning(t('contactPersonMandatoryToast'));
      return;
    }
    // Prototype A keeps Confirm clickable and explains what is missing in a toast.
    if (isFlowA(switchUserFlow)) {
      const missing = firstMissingMandatory();
      if (missing) {
        posToast.error(missing);
        return;
      }
    }
    onConfirm(selectedCustomer, selectedProject || undefined);
  };

  const handleSaveContactPerson = (contactData: ContactPersonData) => {
    // Session only: the mock list is module-level, so it lives until a refresh.
    if (!MOCK_CONTACTS.some(c => c.navn === contactData.name)) {
      MOCK_CONTACTS.push({ id: Math.max(...MOCK_CONTACTS.map(c => c.id)) + 1, navn: contactData.name, tittel: '' });
    }
    setContactPerson(contactData.name);
  };

  // ─── Close on outside click ──────────────────────────────────────────────────

  useEffect(() => {
    function handle(e: MouseEvent) {
      const target = e.target as Node;
      const insideCustomer =
        customerAnchorRef.current?.contains(target) ||
        customerDropdownRef.current?.contains(target);
      if (customerAnchorRef.current && !insideCustomer) setCustomerOpen(false);
      if (projectAnchorRef.current && !projectAnchorRef.current.contains(target) && !projectDropdownRef.current?.contains(target)) setProjectOpen(false);
      if (contactAnchorRef.current && !contactAnchorRef.current.contains(e.target as Node)) setContactOpen(false);
    }
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, []);

  // ─── Escape key ─────────────────────────────────────────────────────────────

  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (scanPanelOpen) {
          closeScanPanel();
        } else if (!showCreateContactPersonModal && !showCreateProjectModal) {
          onClose();
        }
      }
    };
    document.addEventListener('keydown', handle);
    return () => document.removeEventListener('keydown', handle);
  }, [onClose, showCreateContactPersonModal, showCreateProjectModal, scanPanelOpen, closeScanPanel]);

  // ─── Card scan auto-populate ─────────────────────────────────────────────────
  // Runs once when scannedCardData arrives. Looks up customer + project in mock
  // data and populates all relevant form fields.

  useEffect(() => {
    if (!scannedCardData) return;

    // 1. Match customer by customerNumber
    const customer = mockCustomers.find(c => c.customerNumber === scannedCardData.customerNumber);
    if (customer) {
      setSelectedCustomer(customer);
      setCustomerSearch(`${customer.name} (${customer.customerNumber})`);
    }

    // 2. Pre-fill contact person
    if (scannedCardData.contactPerson) {
      setContactPerson(scannedCardData.contactPerson);
    }

    // 3. Match project by nr
    if (scannedCardData.projectNr) {
      const project = mockProjects.find(p => p.nr === scannedCardData.projectNr);
      if (project) {
        setSelectedProject(project);
        setProjectSearch(project.navn);
      }
    }

    // 4. Pre-fill requisition
    if (scannedCardData.requisitionNumber) {
      setRequisitionNumber(scannedCardData.requisitionNumber);
    }

    // 5. Signal the parent that we have consumed the card data
    onCardDataProcessed?.();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scannedCardData]);

  // ─── VIP card auto-populate ─────────────────────────────────────────────────
  // Fields are pre-filled for both Open and Blocked cards so the cashier sees
  // what the card carries; the blocked state is communicated by the header
  // badge + the footer action, not by withholding data.

  useEffect(() => {
    if (!vipCard) return;

    const customer = mockCustomers.find(c => c.customerNumber === vipCard.customerId);
    if (customer) {
      setSelectedCustomer(customer);
      setCustomerSearch(`${customer.name} (${customer.customerNumber})`);
    }

    // The form's Name must read the same as "Kundenavn" in the right-hand
    // panel, which is driven by the matched customer record — the card's own
    // customerName is only the fallback when no record resolves. Locked and
    // card-owned, so each scan overwrites it rather than keeping the previous
    // card's name when concepts are rotated through.
    setDeliveryName(customer?.name || vipCard.customerName);

    // The address block is owned by the card, so each new card overwrites it
    // outright — including clearing it when the card carries no address. Using
    // `prev || …` here left the previous card's address stranded in the form,
    // because this modal's state outlives a single scan.
    setDeliveryAddress1(vipCard.address?.line1 ?? '');
    setDeliveryAddress2(vipCard.address?.line2 ?? '');
    setDeliveryPostalCode(vipCard.address?.postalCode ?? '');
    setDeliveryCity(vipCard.address?.city ?? '');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vipCard]);

  // Keep the active tab valid as VIP mode is switched on/off.
  useEffect(() => {
    if (vipCard) setActiveTab('vipKort');
    else setActiveTab(prev => (prev === 'vipKort' ? 'generelt' : prev));
  }, [vipCard]);

  /**
   * Flow 3 — VIP removal, field-scoped.
   *
   * Re-fetches only the API-sourced customer fields (identity, address, credit
   * limit, project/requisition-required flags) from the standard customer
   * source, and clears the VIP card from the sale. Cashier-entered, sale-scoped
   * fields (requisition number, delivery address, recipient/attention) are
   * deliberately left untouched — this is NOT a full customer wipe/reload.
   */
  const handleVipRemoveOrDismiss = useCallback(() => {
    if (!vipCard) return;

    const refreshed = mockCustomers.find(c => c.customerNumber === vipCard.customerId);
    if (refreshed) {
      setSelectedCustomer(prev => (prev ? { ...prev, ...refreshed } : refreshed));
      setCustomerSearch(`${refreshed.name} (${refreshed.customerNumber})`);
    }

    // Prototype C: dismissing is also the acknowledgement that unblocks the
    // sale. Prototype B has no override, so only the removal below applies.
    if (blockedOverridable) onVipAcknowledged?.();
    onVipRemoved?.();
  }, [vipCard, blockedOverridable, onVipAcknowledged, onVipRemoved]);

  // ─── VIP credit calculation (live — recomputed on every sale-total change) ──
  // Covers both Flow 2 Case A (already over limit at scan) and Case B (crosses
  // the limit mid-sale as line items are added).
  /**
   * Concept "all fields mandatory except Navn". Navn is never mandatory (and is
   * never editable on a VIP card), every other shown field is.
   */
  const vipMandatory = (label: string) =>
    vipCard?.allFieldsMandatory ? `${label} *` : label;

  /**
   * Mandatory-field gate for the VIP card tab: Confirm stays disabled until
   * every starred field holds something. Address lines only count when the card
   * carries an address — the "address fields omitted" concept hides them.
   */
  const vipMandatoryFilled = (() => {
    if (!vipCard) return true;
    const filled = (v: string) => v.trim() !== '';
    // Rekvisisjonsnummer and Mottaker/Att. are always mandatory on the VIP
    // card tab, in every prototype and every card concept — not gated on
    // vipCard.requisitionRequired / allFieldsMandatory. Navn is never
    // mandatory here (it's locked/non-editable instead, see below).
    if (!filled(requisitionNumber)) return false;
    if (!filled(contactPerson)) return false;
    // Prototype A: the first Leveringsadresse line is mandatory whatever the
    // card concept says. Lines 2 and 3 never are.
    if (stackedDeliveryAddress && vipCard.address && !filled(deliveryAddress1)) return false;
    if (vipCard.allFieldsMandatory) {
      // Postnummer / Poststed only exist in prototypes B and C.
      if (vipCard.address && !stackedDeliveryAddress && !(filled(deliveryAddress1) && filled(deliveryPostalCode) && filled(deliveryCity))) return false;
    }
    return true;
  })();

  /** Message for the first empty mandatory field (screen order), or null when all are filled. */
  const firstMissingMandatory = (): string | null => {
    if (!vipCard) return null;
    const empty = (v: string) => v.trim() === '';
    if (empty(requisitionNumber)) return t('fieldMandatoryToast').replace('{field}', t('requisitionRequired').replace(' *', ''));
    if (stackedDeliveryAddress && vipCard.address && empty(deliveryAddress1)) return t('fieldMandatoryToast').replace('{field}', t('vipDeliveryAddress'));
    if (empty(contactPerson)) return t('fieldMandatoryToast').replace('{field}', t('vipRecipient'));
    return null;
  };

  const vipCreditRemaining = vipCard ? vipCard.creditLimit - saleTotal : 0;
  const vipOverLimit = !!vipCard && vipCreditRemaining < 0;
  /* "Blocked — resolvable by removing items" concept: the credit panel keeps
     its default styling — no red border, no "Over credit limit" warning —
     since the blocked notice above already covers the messaging. */
  const protoCCreditStyle = switchUserFlow === 'C';
  /* Prototype C: an open card that tips over its limit reads as Blocked, so it
     gets the same "remove items or remove card" notice as the resolvable concept. */
  /* Resolvable cards are only blocked while over the limit — removing enough
     items lifts the block. */
  const vipStatusBlocked = vipCard?.status === 'blocked' && !(vipCard.blockedResolvableByRemovingItems && !vipOverLimit);
  const openCardOverLimitNotice = protoCCreditStyle && vipOverLimit && vipCard?.status === 'open';
  const vipCreditDangerStyling = vipOverLimit && !vipCard?.blockedResolvableByRemovingItems;

  // ─── Side panel data ─────────────────────────────────────────────────────────

  const customerCardRows: CardRowData[] = selectedCustomer ? [
    { label: t('customerNo'), value: selectedCustomer.customerNumber },
    { label: t('customerName'), value: selectedCustomer.name, badge: selectedCustomer.type },
  ] : [];

  /**
   * Master credit data plus, when a VIP card is registered, the live sale
   * figures. KREDITINFO and the old standalone KREDITT card duplicated each
   * other in a 296px column, so they are one always-visible card now.
   */
  const customerCreditRows: CardRowData[] = selectedCustomer ? (() => {
    // Available credit: credit limit minus total balance (used credit)
    const parseAmount = (v?: string) => {
      if (!v) return NaN;
      return parseFloat(v.replace(/\s/g, ''));
    };
    const customerLimit = parseAmount(selectedCustomer.creditLimit);
    const balance = parseAmount(selectedCustomer.totalBalance);
    const availableCredit = isNaN(customerLimit) || isNaN(balance)
      ? 'N/A'
      : formatAmount(customerLimit - balance);

    const rows: CardRowData[] = [
      { label: t('creditLimit'), value: selectedCustomer.creditLimit || 'N/A' },
      { label: t('availableCredit'), value: availableCredit },
      { label: t('totalBalance'), value: selectedCustomer.totalBalance || 'N/A' },
      { label: t('invoicedBalance'), value: selectedCustomer.invoicedBalance || 'N/A' },
      { label: t('dueBalance'), value: selectedCustomer.dueBalance || 'N/A' },
    ];

    if (vipCard) {
      // The VIP card carries its own, usually lower, limit. Spell it out when
      // it differs, otherwise "Gjenstående" looks like bad arithmetic against
      // the customer's credit limit above.
      if (isNaN(customerLimit) || vipCard.creditLimit !== customerLimit) {
        rows.push({ label: t('vipCreditLimit'), value: formatAmount(vipCard.creditLimit) });
      }
      rows.push({ label: t('vipCreditUsed'), value: formatAmount(saleTotal) });
      rows.push({
        label: t('vipCreditRemaining'),
        value: formatAmount(vipCreditRemaining),
        emphasise: true,
        valueColor: vipOverLimit ? 'var(--destructive)' : undefined,
      });
    }

    return rows;
  })() : [];

  const customerExpandedCard: CardSection[] | null = selectedCustomer ? [
    {
      title: null,
      rows: [
        { label: t('category'), value: selectedCustomer.category || 'N/A' },
        { label: t('mobile'), value: selectedCustomer.mobile || 'N/A' },
        { label: t('emailLabel'), value: selectedCustomer.email || 'N/A' },
      ],
    },
    {
      title: t('addressTitle'),
      rows: [
        { label: t('street'), value: selectedCustomer.street || 'N/A' },
        { label: t('postalCodeAndCity'), value: selectedCustomer.postalCode && selectedCustomer.city ? `${selectedCustomer.postalCode} ${selectedCustomer.city}` : 'N/A' },
      ],
    },
  ] : null;

  const projectCardRows: CardRowData[] = selectedProject ? [
    { label: t('projectNo'), value: selectedProject.nr },
    { label: t('projectName'), value: selectedProject.navn },
  ] : [];

  const projectExpandedCard: CardSection[] | null = selectedProject ? (() => {
    const addressRows: CardRowData[] = [
      { label: t('category'), value: selectedProject.kategori || 'N/A' },
      { label: t('address'), value: selectedProject.adresse || 'N/A' },
      { label: t('location'), value: `${selectedProject.postnr} ${selectedProject.sted}`.trim() || 'N/A' },
      ...(selectedProject.utlopsdato ? [{ label: t('expirationDate'), value: selectedProject.utlopsdato }] : []),
    ];
    const contactRows: CardRowData[] = [
      ...(selectedProject.contactPerson ? [{ label: t('contactPerson'), value: selectedProject.contactPerson }] : []),
      ...(selectedProject.email ? [{ label: t('emailLabel'), value: selectedProject.email }] : []),
      ...(selectedProject.phoneNumber ? [{ label: t('phoneNumber'), value: selectedProject.phoneNumber }] : []),
    ];
    const sections: CardSection[] = [{ title: null, rows: addressRows }];
    if (contactRows.length > 0) sections.push({ title: 'KONTAKT', rows: contactRows });
    return sections;
  })() : null;

  // In VIP mode the Generelt / Leveringsadresse tabs are removed from the tab
  // bar entirely (not disabled) and replaced by a single VIP Kort tab.
  const isVipMode = !!vipCard;

  const tabs: { key: TabKey; label: string; show: boolean }[] = [
    { key: 'generelt', label: t('tabGeneral'), show: !isVipMode },
    { key: 'leveringsadresse', label: t('tabDeliveryAddress'), show: !isVipMode && !isPriceCheckMode },
    { key: 'oioInformation', label: t('tabOioInformation'), show: !isVipMode && erpScenario === 'Aspect4 DK' },
    { key: 'vipKort', label: t('tabVipCard'), show: isVipMode },
  ];

  // ─── Shared input field helper ────────────────────────────────────────────────

  const isDefault = erpScenario !== 'Trygg2000' && erpScenario !== 'AX';

  // Whether we entered the modal via a card scan (banner stays visible for the session)
  const [showScanBanner] = useState(() => !!scannedCardData);

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-40 bg-black opacity-10" onClick={onClose} />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
        <div
          ref={modalRef}
          className="w-[1016px] max-h-[90vh] pointer-events-auto flex flex-col rounded-[var(--radius-sm)]"
          style={{
            background: 'var(--background)',
            boxShadow: '2px 2px 4px rgba(107,107,114,0.06), 3px 10px 15px rgba(107,107,114,0.08)',
            // Small easing on width/height so content-driven rescaling (e.g. notice boxes,
            // expanding lists) doesn't jump — ease in a tad rather than resize instantly.
            transition: 'width 0.18s ease-out, height 0.18s ease-out, max-height 0.18s ease-out',
          }}
        >
          {/* ── Header ── */}
          <div style={{ background: 'var(--card)', borderBottom: '1px solid var(--border)', padding: '22px 21px', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
              <div className="inline-grid grid-cols-[max-content] grid-rows-[max-content] place-items-start relative leading-[0]">
                <div className="[grid-area:1_/_1] relative overflow-clip size-[24px]">
                  <Group />
                </div>
                <span
                  className="[grid-area:1_/_1]"
                  style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700, fontSize: 'var(--text-lg)', color: 'var(--card-foreground)', lineHeight: 1.3, whiteSpace: 'nowrap', marginLeft: 35, marginTop: 3 }}
                >
                  {vipCard ? t('tabVipCard') : t('selectCustomer')}
                </span>
              </div>

              {/* ── VIP status line: "{customer} – VIP card registered – {Open|Blocked}" ──
                  A card that is over its credit limit reads as Blocked here too, not just a
                  true Aspect4-blocked card — same status chip, no separate indicator. */}
              {vipCard && (() => {
                const isBlocked = vipStatusBlocked || vipOverLimit;
                return (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 600, fontSize: 'var(--text-base)', color: 'var(--card-foreground)', lineHeight: 1.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {t('vipCardRegistered')}
                  </span>
                  <span style={{
                    flexShrink: 0,
                    padding: '3px 10px',
                    borderRadius: 'var(--radius)',
                    fontFamily: "'Montserrat', sans-serif",
                    fontWeight: 700,
                    fontSize: 'var(--text-sm)',
                    lineHeight: 1.4,
                    whiteSpace: 'nowrap',
                    // Orange "warning" theme for Blocked, not the red/destructive error theme.
                    color: isBlocked ? 'var(--Orange-Orange-60, #E66F04)' : 'var(--chart-2)',
                    background: isBlocked
                      ? 'var(--Orange-Orange-98, #FFF8F3)'
                      : 'color-mix(in srgb, var(--chart-2) 14%, var(--card))',
                    border: `1px solid ${isBlocked ? 'var(--Orange-Orange-60, #E66F04)' : 'color-mix(in srgb, var(--chart-2) 35%, transparent)'}`,
                  }}>
                    {isBlocked ? t('vipStatusBlocked') : t('vipStatusOpen')}
                  </span>
                </div>
                );
              })()}

              {/* ── Card-scan badge (shown when modal was opened via Ctrl+-) ── */}
              {showScanBanner && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  background: 'color-mix(in srgb, var(--primary) 10%, var(--card))',
                  border: '1px solid color-mix(in srgb, var(--primary) 30%, transparent)',
                  borderRadius: 'var(--radius)',
                  padding: '6px 12px',
                  flexShrink: 0,
                }}>
                  {/* Barcode / card icon */}
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={{ flexShrink: 0 }}>
                    <rect x="1" y="4" width="2" height="10" rx="0.5" fill="var(--primary)" />
                    <rect x="4.5" y="4" width="1" height="10" rx="0.5" fill="var(--primary)" />
                    <rect x="6.5" y="4" width="2" height="10" rx="0.5" fill="var(--primary)" />
                    <rect x="9.5" y="4" width="1" height="10" rx="0.5" fill="var(--primary)" />
                    <rect x="11.5" y="4" width="2" height="10" rx="0.5" fill="var(--primary)" />
                    <rect x="14.5" y="4" width="2" height="10" rx="0.5" fill="var(--primary)" />
                  </svg>
                  <div>
                    <div style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700, fontSize: 'var(--text-sm)', color: 'var(--primary)', lineHeight: 1.3 }}>
                      {t('cardScanned')}
                    </div>
                    <div style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 400, fontSize: 'var(--text-xs)', color: 'var(--muted-foreground)', lineHeight: 1.4 }}>
                      {t('cardScannedDetails')}
                    </div>
                  </div>
                </div>
              )}

              {hasSpecificNumber && customerSearchConcept === 'B' && !syncWording && !rowSync && (
                <SpecificNumberToggle
                  asButton={isFlowD(switchUserFlow)}
                  disabled={axSync && !canSync(filteredCustomers.length, customerQuery)}
                  label={customerToggleLabel}
                  checked={specificNumberOn}
                  onChange={v => { if (v && fakeForceSync('customer', filteredCustomers, filteredCustomers[0]?.customerNumber)) return; if (v && specificLookupBlocked(customerQuery, 'specificCustomerNumberOnly')) return; if (v && axSync && !notifySynced('customer', customerQuery)) return; setSpecificNumberOn(v); setErpFetched(false); }}
                />
              )}
            </div>
          </div>

          {/* ── Tabs — hidden in VIP mode, where VIP Kort is the only tab ── */}
          <div style={{ background: 'var(--card)', boxShadow: '0 3px 3px rgba(107,107,114,0.06)', flexShrink: 0, display: isVipMode ? 'none' : undefined }}>
            <div style={{ display: 'flex', gap: 30, padding: '10px 20px 0', alignItems: 'flex-end' }}>
              {tabs.filter(t => t.show).map(({ key, label }) => {
                const active = activeTab === key;
                return (
                  <button
                    key={key}
                    onClick={() => setActiveTab(key)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      padding: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 6,
                      height: 48,
                      justifyContent: 'flex-end',
                      flexShrink: 0,
                    }}
                  >
                    <span style={{
                      fontFamily: "'Montserrat', sans-serif",
                      fontWeight: 600,
                      fontSize: 'var(--text-base)',
                      color: active ? 'var(--foreground)' : 'var(--primary)',
                      lineHeight: 1.75,
                      whiteSpace: 'nowrap',
                    }}>
                      {label}
                    </span>
                    <div style={{
                      height: 2,
                      width: '100%',
                      background: active ? 'var(--primary)' : 'transparent',
                      borderRadius: 1,
                      transition: 'background 0.15s',
                    }} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── Body ── */}
          <div className="flex-1 flex overflow-hidden">

            {/* Main content column */}
            <div className="flex-1 p-5 overflow-y-auto">
              <div
                className="relative rounded-[4px]"
                style={{ background: 'var(--card)', border: '1px solid var(--border)', padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}
              >

                {/* ═══ GENERELT TAB ═══ */}
                {activeTab === 'generelt' && (
                  <>
                    {/* ── DEFAULT LAYOUT (Nexstep, Aspect4, IFS) ── */}
                    {isDefault && (
                      <>
                        {/* Kunde */}
                        <div>
                          <FieldLabel scanned={showScanBanner && !!selectedCustomer}>{t('customer')}</FieldLabel>
                          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                            <div ref={customerAnchorRef} style={{ flex: 1 }}>
                              <InputBox focused={customerOpen}>
                                <input
                                  ref={customerSearchInputRef}
                                  style={{ ...baseInputStyle, color: customerSearch ? 'var(--foreground)' : 'var(--muted-foreground)' }}
                                  value={customerSearch}
                                  placeholder={specificNumberOn ? t('specificCustomerNumberPlaceholder') : t('customerSearchPlaceholder')}
                                  onChange={e => {
                                    setCustomerSearch(e.target.value);
                                    setCustomerOpen(true);
                                    setErpFetched(false);
                                    if (syncWording || rowSync || axSync) setSpecificNumberOn(false);
                                    if (e.target.value === '') {
                                      setSelectedCustomer(null);
                                    }
                                  }}
                                  onFocus={() => { if (isAutoFocus()) return; cancelCustomerClose(); setCustomerOpen(true); }}
                                  onBlur={() => { customerBlurTimer.current = window.setTimeout(() => setCustomerOpen(false), 150); }}
                                  onKeyDown={e => {
                                    if (e.ctrlKey && e.key === '-') {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      handleFakeScan();
                                    }
                                  }}
                                />
                                <div className="opacity-50 overflow-clip relative shrink-0 size-[14px]">
                                  <Group3 />
                                </div>
                              </InputBox>
                            </div>
                            {scanCustomerCard && <ScanCardButton onClick={() => { if (scanHasResult) { setScanHasResult(false); setCardScanInput(''); } else { setScanPanelOpen(v => !v); } }} active={scanPanelOpen} />}
                            {hasSpecificNumber && customerSearchConcept === 'B' && !syncWording && !rowSync && specificNumberOn && (
                              <GetCustomerButton
                                onClick={() => { setErpFetched(true); cancelCustomerClose(); setCustomerOpen(true); customerSearchInputRef.current?.focus(); }}
                                disabled={customerSearch.trim() === ''}
                              />
                            )}
                          </div>
                        </div>

                        {/* Prosjekt + optional create button */}
                        <div>
                          <FieldLabel scanned={showScanBanner && !!selectedProject}>{t('project')}</FieldLabel>
                          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                            <div ref={projectAnchorRef} style={{ flex: 1 }}>
                              <InputBox focused={projectOpen}>
                                <input
                                  ref={projectSearchInputRef}
                                  style={{ ...baseInputStyle, color: projectSearch ? 'var(--foreground)' : 'var(--muted-foreground)' }}
                                  value={projectSearch}
                                  placeholder={projectSpecificMode ? t('specificProjectNumberPlaceholder') : t('projectSearchPlaceholder')}
                                  onChange={e => { setProjectSearch(e.target.value); setProjectOpen(true); if (syncWording || rowSync || axSync) setSpecificProjectOn(false); if (axSync && e.target.value === '') setSelectedProject(null); }}
                                  onFocus={() => { cancelProjectClose(); setProjectOpen(true); }}
                                  onBlur={() => { projectBlurTimer.current = window.setTimeout(() => setProjectOpen(false), 150); }}
                                />
                                <div className="opacity-50 overflow-clip relative shrink-0 size-[14px]">
                                  <Group3 />
                                </div>
                              </InputBox>
                            </div>
                            {allowCreateProject && (
                              <PlusBtn onClick={() => setShowCreateProjectModal(true)} title={t('createNewProject')} disabled={!selectedCustomer} />
                            )}
                          </div>
                        </div>

                        {!isPriceCheckMode && (
                          <>
                            {/* Kundens referanse */}
                            <div>
                              <FieldLabel>{referenceRequired ? t('customerReferenceRequired') : t('customerReference')}</FieldLabel>
                              <InputBox focused={false}>
                                <input
                                  style={{ ...baseInputStyle, color: customerReference ? 'var(--foreground)' : 'var(--muted-foreground)' }}
                                  value={customerReference}
                                  placeholder={t('customerReferencePlaceholder')}
                                  onChange={e => setCustomerReference(e.target.value)}
                                />
                              </InputBox>
                            </div>

                            {/* Kontaktperson + Rekvisisjonsnummer */}
                            <div style={{ display: 'flex', gap: 22 }}>
                              <div style={{ flex: 1 }}>
                                <FieldLabel>{t('contactPerson')}</FieldLabel>
                                {/* ── CHANGE: flex wrapper + conditional plus button ── */}
                                <div style={{ display: 'flex', gap: 10 }}>
                                  <div ref={contactAnchorRef as React.RefObject<HTMLDivElement>} style={{ flex: 1 }}>
                                    <InputBox
                                      focused={contactOpen}
                                      style={{ cursor: 'pointer' }}
                                    >
                                      <span
                                        style={{ flex: 1, fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-base)', color: contactPerson ? 'var(--foreground)' : 'var(--muted-foreground)', lineHeight: 1.75, userSelect: 'none' }}
                                        onMouseDown={(e) => { e.preventDefault(); setContactOpen(v => !v); }}
                                      >
                                        {contactPerson || t('selectContact')}
                                      </span>
                                      <svg
                                        width="10" height="7" viewBox="0 0 10 7" fill="none"
                                        style={{ transform: contactOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.18s ease-in-out', flexShrink: 0 }}
                                      >
                                        <path d="M1 1L5 5L9 1" stroke="var(--muted-foreground)" strokeWidth="1.3" strokeLinecap="round" />
                                      </svg>
                                    </InputBox>
                                  </div>
                                  {allowCreateContactPerson && (
                                    <ContactPersonPlusBtn onClick={() => setShowCreateContactPersonModal(true)} disabled={!selectedCustomer} />
                                  )}
                                </div>
                              </div>
                              <div style={{ flex: 1 }}>
                                <FieldLabel>{t('requisition')}</FieldLabel>
                                <InputBox focused={false}>
                                  <input
                                    style={{ ...baseInputStyle, color: requisitionNumber ? 'var(--foreground)' : 'var(--muted-foreground)' }}
                                    value={requisitionNumber}
                                    placeholder={t('requisitionPlaceholder')}
                                    onChange={e => setRequisitionNumber(e.target.value)}
                                  />
                                </InputBox>
                              </div>
                            </div>
                          </>
                        )}
                      </>
                    )}

                     {/* ── AX LAYOUT ── */}
                    {erpScenario === 'AX' && (
                      <>
                        {/* Kunde */}
                        <div>
                          <FieldLabel>{t('customer')}</FieldLabel>
                          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                            <div ref={customerAnchorRef} style={{ flex: 1 }}>
                              <InputBox focused={customerOpen}>
                                <input
                                  ref={customerSearchInputRef}
                                  style={{ ...baseInputStyle, color: customerSearch ? 'var(--foreground)' : 'var(--muted-foreground)' }}
                                  value={customerSearch}
                                  placeholder={t('customerSearchPlaceholder')}
                                  onChange={e => {
                                    setCustomerSearch(e.target.value);
                                    setCustomerOpen(true);
                                    if (e.target.value === '') {
                                      setSelectedCustomer(null);
                                    }
                                  }}
                                  onFocus={() => { if (isAutoFocus()) return; setCustomerOpen(true); }}
                                  onBlur={() => setTimeout(() => setCustomerOpen(false), 150)}
                                />
                                <div className="opacity-50 overflow-clip relative shrink-0 size-[14px]">
                                  <Group3 />
                                </div>
                              </InputBox>
                            </div>
                            {scanCustomerCard && <ScanCardButton onClick={() => setScanPanelOpen(v => !v)} active={scanPanelOpen} />}
                          </div>
                        </div>

                        {/* Prosjekt */}
                        <div>
                          <FieldLabel>{t('project')}</FieldLabel>
                          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                            <div ref={projectAnchorRef} style={{ flex: 1 }}>
                              <InputBox focused={projectOpen}>
                                <input
                                  ref={projectSearchInputRef}
                                  style={{ ...baseInputStyle, color: projectSearch ? 'var(--foreground)' : 'var(--muted-foreground)' }}
                                  value={projectSearch}
                                  placeholder={projectSpecificMode ? t('specificProjectNumberPlaceholder') : t('projectSearchPlaceholder')}
                                  onChange={e => { setProjectSearch(e.target.value); setProjectOpen(true); if (syncWording || rowSync || axSync) setSpecificProjectOn(false); if (axSync && e.target.value === '') setSelectedProject(null); }}
                                  onFocus={() => { cancelProjectClose(); setProjectOpen(true); }}
                                  onBlur={() => { projectBlurTimer.current = window.setTimeout(() => setProjectOpen(false), 150); }}
                                />
                                <div className="opacity-50 overflow-clip relative shrink-0 size-[14px]">
                                  <Group3 />
                                </div>
                              </InputBox>
                            </div>
                            {allowCreateProject && (
                              <PlusBtn onClick={() => setShowCreateProjectModal(true)} title={t('createNewProject')} disabled={!selectedCustomer} />
                            )}
                          </div>
                        </div>

                        {/* Kundens referanse */}
                        <div>
                          <FieldLabel>{t('customerReference')}</FieldLabel>
                          <InputBox focused={false}>
                            <input
                              style={{ ...baseInputStyle, color: customerReference ? 'var(--foreground)' : 'var(--muted-foreground)' }}
                              value={customerReference}
                              placeholder={t('customerReferencePlaceholder')}
                              onChange={e => setCustomerReference(e.target.value)}
                            />
                          </InputBox>
                        </div>

                        {/* Kontaktperson (native select) + Rekvisisjonsnummer */}
                        <div style={{ display: 'flex', gap: 22 }}>
                          <div style={{ flex: 1 }}>
                            <FieldLabel>{t('contactPerson')}{axContactRequired ? ' *' : ''}</FieldLabel>
                            {/* ── CHANGE: flex wrapper + conditional plus button ── */}
                            <div style={{ display: 'flex', gap: 10 }}>
                              <InputBox focused={false} style={{ cursor: 'default', flex: 1 }}>
                                <select
                                  value={contactPerson}
                                  onChange={e => setContactPerson(e.target.value)}
                                  style={{ flex: 1, fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-base)', color: contactPerson ? 'var(--foreground)' : 'var(--muted-foreground)', background: 'transparent', border: 'none', outline: 'none', appearance: 'none', cursor: 'pointer' }}
                                >
                                  <option value=""></option>
                                  <option value="John Doe">John Doe</option>
                                  <option value="Jane Smith">Jane Smith</option>
                                  <option value="Mike Johnson">Mike Johnson</option>
                                </select>
                                <svg width="10" height="7" viewBox="0 0 10 7" fill="none" style={{ flexShrink: 0, pointerEvents: 'none' }}>
                                  <path d="M1 1L5 5L9 1" stroke="var(--muted-foreground)" strokeWidth="1.3" strokeLinecap="round" />
                                </svg>
                              </InputBox>
                              {allowCreateContactPerson && (
                                <ContactPersonPlusBtn onClick={() => setShowCreateContactPersonModal(true)} disabled={!selectedCustomer} />
                              )}
                            </div>
                          </div>
                          <div style={{ flex: 1 }}>
                            <FieldLabel>{t('requisition')}</FieldLabel>
                            <InputBox focused={false}>
                              <input
                                style={{ ...baseInputStyle, color: requisitionNumber ? 'var(--foreground)' : 'var(--muted-foreground)' }}
                                value={requisitionNumber}
                                placeholder={t('requisitionPlaceholder')}
                                onChange={e => setRequisitionNumber(e.target.value)}
                              />
                            </InputBox>
                          </div>
                        </div>
                      </>
                    )}

                    {/* ── TRYGG2000 LAYOUT ── */}
                    {erpScenario === 'Trygg2000' && (
                      <>
                        {/* Customer */}
                        <div>
                          <FieldLabel>{t('customer')}</FieldLabel>
                          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                            <div ref={customerAnchorRef} style={{ flex: 1 }}>
                              <InputBox focused={customerOpen}>
                                <input
                                  ref={customerSearchInputRef}
                                  style={{ ...baseInputStyle, color: customerSearch ? 'var(--foreground)' : 'var(--muted-foreground)' }}
                                  value={customerSearch}
                                  placeholder={t('customerSearchPlaceholder')}
                                  onChange={e => {
                                    setCustomerSearch(e.target.value);
                                    setCustomerOpen(true);
                                    if (e.target.value === '') {
                                      setSelectedCustomer(null);
                                    }
                                  }}
                                  onFocus={() => { if (isAutoFocus()) return; setCustomerOpen(true); }}
                                  onBlur={() => setTimeout(() => setCustomerOpen(false), 150)}
                                />
                                <div className="opacity-50 overflow-clip relative shrink-0 size-[14px]">
                                  <Group3 />
                                </div>
                              </InputBox>
                            </div>
                            {scanCustomerCard && <ScanCardButton onClick={() => setScanPanelOpen(v => !v)} active={scanPanelOpen} />}
                          </div>
                        </div>

                        {/* Project */}
                        <div>
                          <FieldLabel>{t('project')}</FieldLabel>
                          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                            <div ref={projectAnchorRef} style={{ flex: 1 }}>
                              <InputBox focused={projectOpen}>
                                <input
                                  ref={projectSearchInputRef}
                                  style={{ ...baseInputStyle, color: projectSearch ? 'var(--foreground)' : 'var(--muted-foreground)' }}
                                  value={projectSearch}
                                  placeholder={projectSpecificMode ? t('specificProjectNumberPlaceholder') : t('projectSearchPlaceholder')}
                                  onChange={e => { setProjectSearch(e.target.value); setProjectOpen(true); if (syncWording || rowSync || axSync) setSpecificProjectOn(false); if (axSync && e.target.value === '') setSelectedProject(null); }}
                                  onFocus={() => { cancelProjectClose(); setProjectOpen(true); }}
                                  onBlur={() => { projectBlurTimer.current = window.setTimeout(() => setProjectOpen(false), 150); }}
                                />
                                <div className="opacity-50 overflow-clip relative shrink-0 size-[14px]">
                                  <Group3 />
                                </div>
                              </InputBox>
                            </div>
                            {allowCreateProject && (
                              <PlusBtn onClick={() => setShowCreateProjectModal(true)} title={t('createNewProject')} disabled={!selectedCustomer} />
                            )}
                          </div>
                        </div>

                        {/* Customer reference + Requisition */}
                        <div style={{ display: 'flex', gap: 22 }}>
                          <div style={{ flex: 1 }}>
                            <FieldLabel>{t('customerReference')}</FieldLabel>
                            <InputBox focused={false}>
                              <input style={{ ...baseInputStyle, color: customerReference ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={customerReference} onChange={e => setCustomerReference(e.target.value)} />
                            </InputBox>
                          </div>
                          <div style={{ flex: 1 }}>
                            <FieldLabel>{t('requisition')}</FieldLabel>
                            <InputBox focused={false}>
                              <input style={{ ...baseInputStyle, color: 'var(--foreground)' }} value={requisitionNumber} onChange={e => setRequisitionNumber(e.target.value)} />
                            </InputBox>
                          </div>
                        </div>

                        {/* Contact person reference + Contact person + plus button */}
                        <div style={{ display: 'flex', gap: 22 }}>
                          <div style={{ flex: 1 }}>
                            <FieldLabel>{t('contactPersonReference')}</FieldLabel>
                            <InputBox focused={false}>
                              <input style={{ ...baseInputStyle, color: contactPersonReference ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={contactPersonReference} placeholder={t('contactPersonReferencePlaceholder')} onChange={e => setContactPersonReference(e.target.value)} />
                            </InputBox>
                          </div>
                          <div style={{ flex: 1 }}>
                            <FieldLabel>{t('contactPerson')}</FieldLabel>
                            <div style={{ display: 'flex', gap: 10 }}>
                              <InputBox focused={false} style={{ flex: 1 }}>
                                <input
                                  style={{ ...baseInputStyle, color: contactPerson ? 'var(--foreground)' : 'var(--muted-foreground)' }}
                                  value={contactPerson}
                                  placeholder={t('contactPersonPlaceholder')}
                                  onChange={e => setContactPerson(e.target.value)}
                                />
                              </InputBox>
                              {/* ── CHANGE: conditional plus button ── */}
                              {allowCreateContactPerson && (
                                <ContactPersonPlusBtn onClick={() => setShowCreateContactPersonModal(true)} disabled={!selectedCustomer} />
                              )}
                            </div>
                          </div>
                        </div>

                        {/* ID-control + Project reference */}
                        <div style={{ display: 'flex', gap: 22 }}>
                          <div style={{ flex: 1 }}>
                            <FieldLabel>{t('idControl')}</FieldLabel>
                            <InputBox focused={false} style={{ opacity: selectedCustomer ? 1 : 0.5 }}>
                              <input 
                                style={{ 
                                  ...baseInputStyle, 
                                  color: idControlName ? 'var(--foreground)' : 'var(--muted-foreground)',
                                  cursor: selectedCustomer ? 'text' : 'not-allowed'
                                }} 
                                value={idControlName} 
                                onChange={e => setIdControlName(e.target.value)} 
                                disabled={!selectedCustomer}
                                placeholder={selectedCustomer ? t('idControlPlaceholder') : t('selectCustomerFirst')}
                              />
                            </InputBox>
                          </div>
                          <div style={{ flex: 1 }}>
                            <FieldLabel>{t('projectReference')}</FieldLabel>
                            <InputBox focused={false}>
                              <input style={{ ...baseInputStyle, color: projectReference ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={projectReference} onChange={e => setProjectReference(e.target.value)} />
                            </InputBox>
                          </div>
                        </div>
                      </>
                    )}
                  </>
                )}

                {/* ═══ LEVERINGSADRESSE TAB ═══ */}
                {activeTab === 'leveringsadresse' && (
                  <>
                    {/* Info banner */}
                    <div style={{ background: 'color-mix(in srgb, var(--primary) 15%, var(--card))', borderRadius: 'var(--radius-sm)', padding: 15 }}>
                      <p style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-base)', color: 'var(--foreground)', lineHeight: 1.75, margin: 0 }}>
                        {t('deliveryAddressInfo')}
                      </p>
                    </div>

                    {/* Navn */}
                    <div>
                      <FieldLabel>{t('name')}</FieldLabel>
                      <InputBox focused={false}>
                        <input style={{ ...baseInputStyle, color: deliveryName ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={deliveryName} placeholder={t('namePlaceholder')} onChange={e => setDeliveryName(e.target.value)} />
                      </InputBox>
                    </div>

                    {/* Adresse 1 + Telefon */}
                    <div style={{ display: 'flex', gap: 22 }}>
                      <div style={{ flex: 1 }}>
                        <FieldLabel>{t('address1')}</FieldLabel>
                        <InputBox focused={false}>
                          <input style={{ ...baseInputStyle, color: deliveryAddress1 ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={deliveryAddress1} placeholder={t('address1Placeholder')} onChange={e => setDeliveryAddress1(e.target.value)} />
                        </InputBox>
                      </div>
                      <div style={{ flex: 1 }}>
                        <FieldLabel>{t('phone')}</FieldLabel>
                        <InputBox focused={false}>
                          <input style={{ ...baseInputStyle, color: deliveryPhone ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={deliveryPhone} placeholder={t('phonePlaceholder')} onChange={e => setDeliveryPhone(e.target.value)} />
                        </InputBox>
                      </div>
                    </div>

                    {/* Adresse 2 + E-post */}
                    <div style={{ display: 'flex', gap: 22 }}>
                      <div style={{ flex: 1 }}>
                        <FieldLabel>{t('address2')}</FieldLabel>
                        <InputBox focused={false}>
                          <input style={{ ...baseInputStyle, color: deliveryAddress2 ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={deliveryAddress2} placeholder={t('address2Placeholder')} onChange={e => setDeliveryAddress2(e.target.value)} />
                        </InputBox>
                      </div>
                      <div style={{ flex: 1 }}>
                        <FieldLabel>{t('email')}</FieldLabel>
                        <InputBox focused={false}>
                          <input style={{ ...baseInputStyle, color: deliveryEmail ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={deliveryEmail} placeholder={t('emailPlaceholder')} onChange={e => setDeliveryEmail(e.target.value)} />
                        </InputBox>
                      </div>
                    </div>

                    {/* Postnummer + By */}
                    <div style={{ display: 'flex', gap: 22 }}>
                      <div style={{ width: 160 }}>
                        <FieldLabel>{t('postalCode')}</FieldLabel>
                        <InputBox focused={false}>
                          <input style={{ ...baseInputStyle, color: deliveryPostalCode ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={deliveryPostalCode} placeholder={t('postalCodePlaceholder')} onChange={e => setDeliveryPostalCode(e.target.value)} />
                        </InputBox>
                      </div>
                      <div style={{ flex: 1 }}>
                        <FieldLabel>{t('city')}</FieldLabel>
                        <InputBox focused={false}>
                          <input style={{ ...baseInputStyle, color: deliveryCity ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={deliveryCity} placeholder={t('cityPlaceholder')} onChange={e => setDeliveryCity(e.target.value)} />
                        </InputBox>
                      </div>
                    </div>
                  </>
                )}

                {/* ═══ VIP KORT TAB (Aspect4 DK / Prototype C) ═══ */}
                {/* Fields are the same cashier-entered, sale-scoped fields as the
                    Generelt / Leveringsadresse tabs — only relocated here. */}
                {activeTab === 'vipKort' && vipCard && (
                  <>
                    {/* Blocked notice — reuses the existing orange "warning" theme
                        (same tokens as CustomerBadge's Flow A blocked banner), not
                        the red/destructive error theme. The "remove items or remove
                        card" copy is only logically tied to actually being over the
                        credit limit right now — if this concept's card isn't (yet)
                        over limit, fall back to the general blocked copy, since no
                        other reason for this concept's block is modeled. */}
                    {(vipStatusBlocked || openCardOverLimitNotice) && (
                      <div style={{
                        background: 'var(--Orange-Orange-98, #FFF8F3)',
                        border: '1px solid var(--Orange-Orange-60, #E66F04)',
                        borderRadius: 'var(--radius-sm)',
                        padding: 15,
                      }}>
                        <p style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-base)', color: 'var(--foreground)', lineHeight: 1.75, margin: 0 }}>
                          {(vipCard.blockedResolvableByRemovingItems && vipOverLimit) || openCardOverLimitNotice
                            ? t('vipBlockedRemoveItemsOrCard')
                            : (blockedOverridable ? t('vipBlockedInfo') : t('vipBlockedHardStop'))}
                        </p>
                      </div>
                    )}

                    {/* Rekvisisjonsnummer — always mandatory on the VIP card
                        tab, regardless of card concept or prototype. */}
                    <div>
                      <FieldLabel>{t('requisitionRequired')}</FieldLabel>
                      <InputBox focused={false}>
                        <input style={{ ...baseInputStyle, color: requisitionNumber ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={requisitionNumber} placeholder={t('requisitionPlaceholder')} onChange={e => setRequisitionNumber(e.target.value)} />
                      </InputBox>
                    </div>

                    {/* Leveringsadresse — 3 lines. Navn is the one field never
                        marked mandatory, and always locked on a VIP card. */}
                    <div>
                      <FieldLabel>{t('name')}</FieldLabel>
                      <InputBox focused={false} style={{ background: 'var(--muted)' }}>
                        <input
                          style={{ ...baseInputStyle, color: 'var(--muted-foreground)', cursor: 'not-allowed' }}
                          value={deliveryName}
                          placeholder={t('namePlaceholder')}
                          readOnly
                          disabled
                        />
                      </InputBox>
                    </div>

                    {/* Concept "address fields omitted": a card with no address
                        hides Adresse / Postnummer / Poststed outright rather than
                        showing three empty boxes. */}
                    {vipCard.address && (stackedDeliveryAddress ? (
                      /* Prototypes A and C: three plain Leveringsadresse lines. The
                         first is always mandatory, the other two never are. */
                      <>
                        <div>
                          <FieldLabel>{`${t('vipDeliveryAddress')} *`}</FieldLabel>
                          <InputBox focused={false}>
                            <input style={{ ...baseInputStyle, color: deliveryAddress1 ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={deliveryAddress1} placeholder={t('address1Placeholder')} onChange={e => setDeliveryAddress1(e.target.value)} />
                          </InputBox>
                        </div>
                        <div>
                          <FieldLabel style={{ visibility: 'hidden' }}>{t('vipDeliveryAddress')}</FieldLabel>
                          <InputBox focused={false}>
                            <input aria-label={t('vipDeliveryAddress')} style={{ ...baseInputStyle, color: deliveryAddress2 ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={deliveryAddress2} placeholder={t('address1Placeholder')} onChange={e => setDeliveryAddress2(e.target.value)} />
                          </InputBox>
                        </div>
                        <div>
                          <FieldLabel style={{ visibility: 'hidden' }}>{t('vipDeliveryAddress')}</FieldLabel>
                          <InputBox focused={false}>
                            <input aria-label={t('vipDeliveryAddress')} style={{ ...baseInputStyle, color: deliveryAddress3 ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={deliveryAddress3} placeholder={t('address1Placeholder')} onChange={e => setDeliveryAddress3(e.target.value)} />
                          </InputBox>
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <FieldLabel>{vipMandatory(t('vipAddress1'))}</FieldLabel>
                          <InputBox focused={false}>
                            <input style={{ ...baseInputStyle, color: deliveryAddress1 ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={deliveryAddress1} placeholder={t('address1Placeholder')} onChange={e => setDeliveryAddress1(e.target.value)} />
                          </InputBox>
                        </div>

                        <div style={{ display: 'flex', gap: 22 }}>
                          <div style={{ width: 160 }}>
                            <FieldLabel>{vipMandatory(t('postalCode'))}</FieldLabel>
                            <InputBox focused={false}>
                              <input style={{ ...baseInputStyle, color: deliveryPostalCode ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={deliveryPostalCode} placeholder={t('postalCodePlaceholder')} onChange={e => setDeliveryPostalCode(e.target.value)} />
                            </InputBox>
                          </div>
                          <div style={{ flex: 1 }}>
                            <FieldLabel>{vipMandatory(t('city'))}</FieldLabel>
                            <InputBox focused={false}>
                              <input style={{ ...baseInputStyle, color: deliveryCity ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={deliveryCity} placeholder={t('cityPlaceholder')} onChange={e => setDeliveryCity(e.target.value)} />
                            </InputBox>
                          </div>
                        </div>
                      </>
                    ))}

                    {/* Mottaker / Att. — always mandatory on the VIP card
                        tab, regardless of card concept or prototype. */}
                    <div>
                      <FieldLabel>{`${t('vipRecipient')} *`}</FieldLabel>
                      <InputBox focused={false}>
                        <input style={{ ...baseInputStyle, color: contactPerson ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={contactPerson} placeholder={t('vipRecipientPlaceholder')} onChange={e => setContactPerson(e.target.value)} />
                      </InputBox>
                    </div>
                  </>
                )}

                {/* ═══ OIO INFORMATION TAB (Aspect4 DK) ═══ */}
                {activeTab === 'oioInformation' && (
                  <>
                    {/* OIO EAN */}
                    <div>
                      <FieldLabel>{t('oioEan')}</FieldLabel>
                      <InputBox focused={false} style={{ cursor: 'default' }}>
                        <select
                          value={oioEan}
                          onChange={e => setOioEan(e.target.value)}
                          style={{ flex: 1, fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-base)', color: oioEan ? 'var(--foreground)' : 'var(--muted-foreground)', background: 'transparent', border: 'none', outline: 'none', appearance: 'none', cursor: 'pointer' }}
                        >
                          <option value="">{t('selectEan')}</option>
                          <option value="5790000123456">5790000123456</option>
                          <option value="5790000654321">5790000654321</option>
                        </select>
                        <svg width="10" height="7" viewBox="0 0 10 7" fill="none" style={{ flexShrink: 0, pointerEvents: 'none' }}>
                          <path d="M1 1L5 5L9 1" stroke="var(--muted-foreground)" strokeWidth="1.3" strokeLinecap="round" />
                        </svg>
                      </InputBox>
                    </div>

                    {/* OIO Reference */}
                    <div>
                      <FieldLabel>{t('oioReference')}</FieldLabel>
                      <InputBox focused={false}>
                        <input style={{ ...baseInputStyle, color: oioReference ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={oioReference} onChange={e => setOioReference(e.target.value)} />
                      </InputBox>
                    </div>

                    {/* OIO Accounting + Customer reference */}
                    <div style={{ display: 'flex', gap: 22 }}>
                      <div style={{ flex: 1 }}>
                        <FieldLabel>{t('oioAccounting')}</FieldLabel>
                        <InputBox focused={false}>
                          <input style={{ ...baseInputStyle, color: oioAccounting ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={oioAccounting} placeholder={t('accountingPlaceholder')} onChange={e => setOioAccounting(e.target.value)} />
                        </InputBox>
                      </div>
                      {erpScenario !== 'Aspect4 DK' && (
                        <div style={{ flex: 1 }}>
                          <FieldLabel>{t('customerReference')}</FieldLabel>
                          <InputBox focused={false}>
                            <input style={{ ...baseInputStyle, color: oioCustomerReference ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={oioCustomerReference} placeholder={t('customerReferencePlaceholder')} onChange={e => setOioCustomerReference(e.target.value)} />
                          </InputBox>
                        </div>
                      )}
                    </div>

                    {/* Requisition + Contact person reference */}
                    {erpScenario !== 'Aspect4 DK' && (
                    <div style={{ display: 'flex', gap: 22 }}>
                      <div style={{ flex: 1 }}>
                        <FieldLabel>{t('requisitionRequired')}</FieldLabel>
                        <InputBox focused={false}>
                          <input style={{ ...baseInputStyle, color: oioRequisition ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={oioRequisition} placeholder={t('requisitionPlaceholder')} onChange={e => setOioRequisition(e.target.value)} />
                        </InputBox>
                      </div>
                      <div style={{ flex: 1 }}>
                        <FieldLabel>{t('contactPersonReferenceRequired')}</FieldLabel>
                        <InputBox focused={false}>
                          <input style={{ ...baseInputStyle, color: oioContactPersonReference ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={oioContactPersonReference} placeholder={t('contactPersonReferencePlaceholder')} onChange={e => setOioContactPersonReference(e.target.value)} />
                        </InputBox>
                      </div>
                    </div>
                    )}

                    {/* Contact person select + plus button */}
                    {erpScenario !== 'Aspect4 DK' && (
                    <div style={{ display: 'flex', gap: 22 }}>
                      <div style={{ flex: 1 }}>
                        <FieldLabel>{t('contactPerson')}</FieldLabel>
                        <div style={{ display: 'flex', gap: 10 }}>
                          <InputBox focused={false} style={{ flex: 1, cursor: 'default' }}>
                            <select
                              value={oioContactPerson}
                              onChange={e => setOioContactPerson(e.target.value)}
                              style={{ flex: 1, fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-base)', color: oioContactPerson ? 'var(--foreground)' : 'var(--muted-foreground)', background: 'transparent', border: 'none', outline: 'none', appearance: 'none', cursor: 'pointer' }}
                            >
                              <option value="">{t('selectContactPerson')}</option>
                              <option value="anders">Anders Andersen</option>
                              <option value="birgitte">Birgitte Nielsen</option>
                              <option value="christian">Christian Larsen</option>
                              <option value="dorte">Dorte Hansen</option>
                            </select>
                            <svg width="10" height="7" viewBox="0 0 10 7" fill="none" style={{ flexShrink: 0, pointerEvents: 'none' }}>
                              <path d="M1 1L5 5L9 1" stroke="var(--muted-foreground)" strokeWidth="1.3" strokeLinecap="round" />
                            </svg>
                          </InputBox>
                          {/* ── CHANGE: conditional plus button ── */}
                          {allowCreateContactPerson && (
                            <ContactPersonPlusBtn onClick={() => setShowCreateContactPersonModal(true)} disabled={!selectedCustomer} />
                          )}
                        </div>
                      </div>
                      <div style={{ flex: 1 }}>
                        <FieldLabel>{t('projectReference')}</FieldLabel>
                        <InputBox focused={false}>
                          <input style={{ ...baseInputStyle, color: oioProjectReference ? 'var(--foreground)' : 'var(--muted-foreground)' }} value={oioProjectReference} placeholder={t('projectReferencePlaceholder')} onChange={e => setOioProjectReference(e.target.value)} />
                        </InputBox>
                      </div>
                    </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* ── Side panel ── */}
            <div
              style={{ width: 296, borderLeft: '1px solid var(--border)', padding: 20, display: scanPanelOpen ? 'none' : 'flex', flexDirection: 'column', gap: 20, overflowY: 'auto', alignSelf: 'stretch', flexShrink: 0, background: 'var(--background)' }}
            >
              {/* Kunde card is suppressed in VIP mode (Prototype C): the card already
                  identifies the customer in the header, so Credit is the only panel
                  that adds information here. */}
              {selectedCustomer && !isVipMode && <CustomerNotices customer={selectedCustomer} />}
              {selectedCustomer && !isVipMode && (
                <InfoCard
                  title={t('customerInfoTitle')}
                  expandLabel={t('expandCustomerDetails')}
                  collapseLabel={t('collapseCustomerDetails')}
                  rows={customerCardRows}
                  expandedCard={customerExpandedCard}
                />
              )}

              {selectedProject && (
                <InfoCard
                  title={t('projectInfoTitle')}
                  expandLabel={t('expandProjectDetails')}
                  collapseLabel={t('collapseProjectDetails')}
                  rows={projectCardRows}
                  expandedCard={projectExpandedCard}
                />
              )}

              {/* ── Credit — master figures + live sale total (Flow 2) ── */}
              {selectedCustomer && (
                <EgList
                  title={t('creditTitle')}
                  rows={customerCreditRows}
                  tone={vipCreditDangerStyling && !protoCCreditStyle ? 'danger' : 'default'}
                  /* Flow 2: over limit is a visible warning, never a hard stop.
                     Prototype C: grey border, label top right, no icon. */
                  footer={vipCreditDangerStyling && !protoCCreditStyle && <OverLimitWarning label={t('overCreditLimit')} />}
                  headerTrailing={vipCreditDangerStyling && protoCCreditStyle ? <OverLimitLabel label={t('overCreditLimit')} /> : undefined}
                />
              )}
            </div>

          {/* ── Scan panel (right sidebar) ── */}
          {scanPanelOpen && (
            <div style={{
              width: 336,
              flexShrink: 0,
              background: 'var(--background)',
              borderLeft: '1px solid var(--border)',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
            }}>
              <style>{`
                @keyframes scanCaret {
                  0%, 100% { opacity: 1; }
                  50% { opacity: 0; }
                }
                .scan-caret-blink { animation: scanCaret 1s step-end infinite; }
              `}</style>
              <div style={{ padding: 20, flex: 1, display: 'flex', flexDirection: 'column', gap: 20, overflowY: 'auto' }}>
                {scanHasResult && selectedCustomer ? (
                  /* ── Result view: info cards matching right panel ── */
                  <>
                    <CustomerNotices customer={selectedCustomer} />
                    <InfoCard
                      title={t('customerInfoTitle')}
                      expandLabel={t('expandCustomerDetails')}
                      collapseLabel={t('collapseCustomerDetails')}
                      rows={customerCardRows}
                      expandedCard={customerExpandedCard}
                    />
                    <EgList
                      title={t('creditTitle')}
                      rows={customerCreditRows}
                      tone={vipCreditDangerStyling && !protoCCreditStyle ? 'danger' : 'default'}
                      footer={vipCreditDangerStyling && !protoCCreditStyle && <OverLimitWarning label={t('overCreditLimit')} />}
                      headerTrailing={vipCreditDangerStyling && protoCCreditStyle ? <OverLimitLabel label={t('overCreditLimit')} /> : undefined}
                    />
                    {selectedProject && (
                      <InfoCard
                        title={t('projectInfoTitle')}
                        expandLabel={t('expandProjectDetails')}
                  collapseLabel={t('collapseProjectDetails')}
                        rows={projectCardRows}
                        expandedCard={projectExpandedCard}
                      />
                    )}
                  </>
                ) : (
                  /* ── Search view ── */
                  <div style={{
                    background: 'var(--card)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius)',
                    padding: 20,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}>
                    <FieldLabel>Søk kundekort</FieldLabel>

                    <div style={{
                      height: 48,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '0 14px',
                      background: 'var(--card)',
                      border: '2px solid var(--primary)',
                      borderRadius: 'var(--radius)',
                      boxShadow: 'inset 2px 2px 3px rgba(0,0,0,0.08)',
                      position: 'relative',
                    }}>
                      <div style={{ flex: 1, display: 'flex', alignItems: 'center', position: 'relative', minWidth: 0 }}>
                        {!cardScanInput && !scanInputFocused && (
                          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', pointerEvents: 'none', gap: 1 }}>
                            <span style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-base)', color: 'var(--muted-foreground)', lineHeight: 1.75, whiteSpace: 'nowrap' }}>
                              Scan card or type to search
                            </span>
                            <span
                              className="scan-caret-blink"
                              style={{ display: 'inline-block', width: 1.5, height: 15, background: 'var(--foreground)', marginLeft: 2, flexShrink: 0 }}
                            />
                          </div>
                        )}
                        <input
                          ref={scanPanelInputRef}
                          value={cardScanInput}
                          onChange={e => setCardScanInput(e.target.value)}
                          onFocus={() => setScanInputFocused(true)}
                          onBlur={() => setScanInputFocused(false)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') { e.preventDefault(); handleScanSearch(); }
                            if (e.key === 'Escape') { e.stopPropagation(); closeScanPanel(); }
                            if (e.ctrlKey && e.key === '-') {
                              e.preventDefault();
                              e.stopPropagation();
                              handleFakeScan();
                              closeScanPanel();
                            }
                          }}
                          style={{
                            width: '100%',
                            border: 'none',
                            outline: 'none',
                            background: 'transparent',
                            fontFamily: "'Montserrat', sans-serif",
                            fontSize: 'var(--text-base)',
                            color: 'var(--foreground)',
                            lineHeight: 1.75,
                            caretColor: 'var(--foreground)',
                          }}
                        />
                      </div>
                      <div style={{ opacity: 0.5, width: 14, height: 14, flexShrink: 0, position: 'relative' }}>
                        <Group3 />
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', paddingTop: 10 }}>
                      <button
                        onClick={handleScanSearch}
                        style={{
                          height: 48,
                          minWidth: 100,
                          padding: '6px 20px',
                          background: 'var(--primary)',
                          border: 'none',
                          borderRadius: 'var(--radius)',
                          cursor: 'pointer',
                          fontFamily: "'Montserrat', sans-serif",
                          fontWeight: 'var(--font-weight-semibold)' as React.CSSProperties['fontWeight'],
                          fontSize: 'var(--text-lg)',
                          color: 'var(--primary-foreground)',
                          lineHeight: 1.75,
                          whiteSpace: 'nowrap',
                          transition: 'background 0.12s',
                        }}
                        onMouseEnter={e => (e.currentTarget.style.background = 'color-mix(in srgb, var(--primary) 88%, black)')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'var(--primary)')}
                      >
                        Søk
                      </button>
                      <button
                        onClick={closeScanPanel}
                        style={{
                          height: 48,
                          minWidth: 100,
                          padding: '6px 20px',
                          background: 'var(--card)',
                          border: '1px solid var(--border)',
                          borderRadius: 'var(--radius)',
                          cursor: 'pointer',
                          fontFamily: "'Montserrat', sans-serif",
                          fontWeight: 'var(--font-weight-semibold)' as React.CSSProperties['fontWeight'],
                          fontSize: 'var(--text-sm)',
                          color: 'var(--foreground)',
                          lineHeight: 1.75,
                          whiteSpace: 'nowrap',
                          transition: 'background 0.12s',
                        }}
                        onMouseEnter={e => (e.currentTarget.style.background = 'var(--secondary)')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'var(--card)')}
                      >
                        Avbryt
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
          </div>

          {/* ── Footer ── */}
          <div style={{ flexShrink: 0 }}>
            <ModalCTAFooter
              onCancel={onClose}
              onConfirm={handleConfirm}
              cancelText={t('cancel')}
              confirmText={t('confirm')}
              confirmDisabled={referenceRequired ? false : (!selectedCustomer || (!isFlowA(switchUserFlow) && !vipMandatoryFilled))}
              extraAction={vipCard ? {
                label: t('removeVipCard'),
                onClick: handleVipRemoveOrDismiss,
                disabled: vipCardPending,
              } : undefined}
            />
          </div>
        </div>
      </div>

      {/* ─── Floating dropdowns — rendered outside modal ──────────────────────── */}
      <CustomerDropdownTable
        rect={customerRect}
        modalRight={modalRect?.right ?? null}
        rows={syncCustomerRows}
        hoveredIdx={hoveredCustomer}
        onHover={setHoveredCustomer}
        onSelect={r => { if (r.id !== 'erp-fetch') handleCustomerSelect(r as Customer); }}
        rowAction={customerRowAction}
        panelRef={customerDropdownRef}
        awaitingInput={customerQuery === '' && !axSync}
        suggestSpecificNumber={hasSpecificNumber && !specificNumberOn}
        emptyText={axSync && !specificNumberOn ? t('noCustomerSyncHint') : undefined}
        bsTable={brandSyncEnabled && erpScenario === 'AX'}
        axColumns={erpScenario === 'AX'}
        topSlot={showSpecificFallback ? (
          <SpecificNumberToggle
            label={t('getCustomerWithSpecificNumber')}
            checked={specificNumberOn}
            onChange={v => {
              setSpecificNumberOn(v);
              setErpFetched(v);
              cancelCustomerClose();
              setCustomerOpen(true);
              customerSearchInputRef.current?.focus();
            }}
          />
        ) : syncWording ? (showSyncCustomer ? (
          <SyncButton
            label={filteredCustomers.length === 0 ? t('getCustomer') : t('syncCustomer')}
            disabled={false}
            onClick={() => { setSpecificNumberOn(true); setErpFetched(true); cancelCustomerClose(); setCustomerOpen(true); customerSearchInputRef.current?.focus(); }}
          />
        ) : undefined) : hasSpecificNumber && !rowSync && customerSearchConcept === 'A' ? (
          <SpecificNumberToggle
            asButton={isFlowD(switchUserFlow)}
            disabled={axSync && !canSync(filteredCustomers.length, customerQuery)}
            label={customerToggleLabel}
            checked={specificNumberOn}
            onChange={v => {
              if (v && fakeForceSync('customer', filteredCustomers, filteredCustomers[0]?.customerNumber)) return;
              if (v && specificLookupBlocked(customerQuery, 'specificCustomerNumberOnly')) return;
              if (v && axSync && !notifySynced('customer', customerQuery)) return;
              setSpecificNumberOn(v);
              setErpFetched(false);
              cancelCustomerClose();
              setCustomerOpen(true);
              customerSearchInputRef.current?.focus();
            }}
          />
        ) : undefined}
      />
      <ProjectDropdownTable
        rect={projectRect}
        modalRight={modalRect?.right ?? null}
        rows={syncProjectRows}
        hoveredIdx={hoveredProject}
        onHover={setHoveredProject}
        onSelect={r => { if (r.id !== 'erp-fetch') handleProjectSelect(r); }}
        rowAction={projectRowAction}
        panelRef={projectDropdownRef}
        suggestSpecificNumber={hasSpecificProject && !specificProjectOn}
        emptyText={axSync && !specificProjectOn ? t('noProjectSyncHint') : undefined}
        bsTable={brandSyncEnabled && erpScenario === 'AX'}
        axColumns
        topSlot={(() => {
          const specificSlot = syncWording ? (showSyncProject ? (
            <SyncButton
              label={t('syncProjects')}
              disabled={false}
              onClick={() => { setSpecificProjectOn(true); cancelProjectClose(); setProjectOpen(true); projectSearchInputRef.current?.focus(); }}
            />
          ) : undefined) : hasSpecificProject && !rowSync ? (
            <SpecificNumberToggle
              asButton={isFlowD(switchUserFlow)}
              disabled={axSync && !canSync(filteredProjects.length, projectSearch)}
              label={isFlowD(switchUserFlow) ? t(axSync ? 'syncProjectFromAx' : 'getProjectWithSpecificNumber') : t('specificProjectNumber')}
              checked={specificProjectOn}
              onChange={v => { if (v && fakeForceSync('project', filteredProjects, filteredProjects[0]?.nr)) return; if (v && specificLookupBlocked(projectSearch, 'specificProjectNumberOnly')) return; if (v && axSync && !notifySynced('project', projectSearch)) return; setSpecificProjectOn(v); cancelProjectClose(); setProjectOpen(true); projectSearchInputRef.current?.focus(); }}
            />
          ) : undefined;
          const expiredSlot = showExpiredProjectsToggle && (!projectSpecificMode || isFlowA(switchUserFlow)) ? (
            <SpecificNumberToggle
              label={t('includeExpiredProjects')}
              checked={includeExpired}
              onChange={v => { setIncludeExpired(v); cancelProjectClose(); setProjectOpen(true); projectSearchInputRef.current?.focus(); }}
            />
          ) : undefined;
          return specificSlot || expiredSlot ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 24 }}>
              {expiredSlot}
              {specificSlot}
            </div>
          ) : undefined;
        })()}
      />
      <ContactSelectList
        anchorRef={contactAnchorRef as React.RefObject<HTMLElement>}
        open={contactOpen}
        selected={contactPerson}
        onSelect={setContactPerson}
        onClose={() => setContactOpen(false)}
      />

      {/* ─── Sub-modals ────────────────────────────────────────────────────────── */}
      {showCreateProjectModal && (
        <CreateNewProjectModal
          onClose={() => setShowCreateProjectModal(false)}
          customerName={selectedCustomer?.name}
          initialName={projectSearch.trim() !== selectedProject?.navn ? projectSearch.trim() : ''}
          onProjectCreated={handleProjectCreated}
        />
      )}
      {showCreateContactPersonModal && (
        <CreateNewContactPersonModal
          isOpen={showCreateContactPersonModal}
          onClose={() => setShowCreateContactPersonModal(false)}
          onSave={handleSaveContactPerson}
        />
      )}
    </>
  );
}
