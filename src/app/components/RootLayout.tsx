import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { Toaster } from 'sonner@2.0.3';
import { HeaderWithMenu } from './HeaderWithMenu';
import { PrototypeBar, PROTOTYPE_BAR_HEIGHT } from './PrototypeBar';
import { SwitchUserModalFlowB } from './SwitchUserModalFlowB';
import { CustomerSelectionModal } from './CustomerSelectionModal';
import { PdaModal } from './PdaModal';
import { PickupModal } from './PickupModal';
import { InventorySearchModal } from './InventorySearchModal';
import { ItemConfigurationModal } from './ItemConfigurationModal';
import { PaymentFlowModal } from './PaymentFlowModal';
import { PackingSlipSignatureModal } from './PackingSlipSignatureModal';
import { DeliveryNoteModal } from './DeliveryNoteModal';
import { FakturaModal } from './FakturaModal';
import { HovedordreModal } from './HovedordreModal';
import ProfileBadge from './ProfileBadge';
import ToastParkertSalg from '../imports/ToastParkertSalg';
import ToastLogoutSuccess from '../imports/ToastLogoutSuccess';
import { useSettings } from '../contexts/SettingsContext';
import { POSProvider } from '../contexts/POSContext';
import { usePOS } from '../contexts/POSContext';
import { useModalParams } from '../hooks/useModalParams';
import type { OrderLineState, VipCardData, VipCardStatus } from '../types/pos';
import type { ScannedCardData } from './CustomerSelectionModal';
import { playBarcodeBeep } from '../utils/scanSound';
import { formatAmount } from '../utils/formatAmount';
import type { ScannedArticleData } from './InventorySearchModal';
import { calculateSmartPrice, getMockItemMetadata, getItemLabels, parsePriceString } from './pricingUtils';
import { EgConfirmModal } from './EgConfirmModal';
import { SaleInProgressModal } from './SaleInProgressModal';
import { ParkedSalesPanel } from './ParkedSalesPanel';
import { AlertCircle } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { posToast } from '../utils/posToast';
import { FLOW_DESCRIPTIONS, PRICE_CHECK_LOCK_DESCRIPTIONS, prototypeToast } from '../utils/prototypeDescriptions';
import { isFlowA, lockConceptForFlow, parkingConceptForFlow } from '../utils/settingsUrl';

// ─── Mock pools for fake card scans (mirrors CustomerSelectionModal data) ──────
const SCAN_CUSTOMERS = [
  { customerNumber: '399999', contactPersons: ['Ariel Havmøy', 'Simba Løvansen'],       projectNrs: ['399999', '310601'] },
  { customerNumber: '400000', contactPersons: ['Ariel Havmøy', 'Simba Løvansen'],       projectNrs: ['399999', '76589'] },
  { customerNumber: '400001', contactPersons: ['Elsa Frostheim', 'Woody Cowboygaard'],  projectNrs: ['240209', '76712'] },
  { customerNumber: '400002', contactPersons: ['Moana Havdatter', 'Ariel Havmøy'],      projectNrs: ['76845', '76923'] },
  { customerNumber: '400003', contactPersons: ['Simba Løvansen', 'Elsa Frostheim'],     projectNrs: ['77014', '77156'] },
  { customerNumber: '400004', contactPersons: ['Woody Cowboygaard', 'Moana Havdatter'], projectNrs: ['76589', '399999'] },
  { customerNumber: '400005', contactPersons: ['Ariel Havmøy', 'Elsa Frostheim'],       projectNrs: ['76712', '240209'] },
  { customerNumber: '400006', contactPersons: ['Simba Løvansen', 'Woody Cowboygaard'],  projectNrs: ['76845', '77014'] },
  { customerNumber: '400007', contactPersons: ['Moana Havdatter', 'Ariel Havmøy'],      projectNrs: ['76923', '77156'] },
  { customerNumber: '400008', contactPersons: ['Elsa Frostheim', 'Simba Løvansen'],     projectNrs: ['310601', '76589'] },
  { customerNumber: '400009', contactPersons: ['Woody Cowboygaard', 'Moana Havdatter'], projectNrs: ['240209', '76712'] },
  { customerNumber: '400010', contactPersons: ['Ariel Havmøy', 'Elsa Frostheim'],       projectNrs: ['77014', '76845'] },
  { customerNumber: '400014', contactPersons: ['Simba Løvansen', 'Ariel Havmøy'],       projectNrs: ['76923', '77156'] },
  { customerNumber: '400015', contactPersons: ['Moana Havdatter', 'Woody Cowboygaard'], projectNrs: ['399999', '310601'] },
  { customerNumber: '400017', contactPersons: ['Elsa Frostheim', 'Moana Havdatter'],    projectNrs: ['76589', '77014'] },
];

function pickRandom<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }

function generateFakeCardScan(): ScannedCardData {
  const pool = pickRandom(SCAN_CUSTOMERS);
  return {
    customerNumber:    pool.customerNumber,
    contactPerson:     pickRandom(pool.contactPersons),
    projectNr:         pickRandom(pool.projectNrs),
    requisitionNumber: `REK-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000)}`,
    cardId:            `CARD-${pool.customerNumber}-${Math.floor(Math.random() * 90000) + 10000}`,
  };
}

// ─── Fake VIP card scans (Aspect4 DK / Prototypes B & C) ─────────────────────
// Customer numbers mirror mockCustomers in CustomerSelectionModal so the lookup
// by customerNumber resolves to a real record.
//
// The seven concepts under review, one per scan. Deliberately a rotation rather
// than a random draw: random made some concepts hard to reach when testing.
const VIP_SCAN_CONCEPTS: {
  /** Short name of the concept, surfaced in the scan toast */
  concept: string;
  customerNumber: string;
  name: string;
  status: VipCardStatus;
  address?: { line1: string; postalCode: string; city: string };
  allFieldsMandatory?: boolean;
  blockedResolvableByRemovingItems?: boolean;
  /** Fixed credit limit, so this concept reliably renders over its limit
   * rather than depending on the random pool in generateFakeVipScan(). */
  fixedCreditLimit?: number;
  /** Parked, not deleted: skipped in the scan rotation while Prototype C is
   * active. Remove the flag to bring the concept back. */
  hiddenInProtoC?: boolean;
  /** Prototype C only: this concept leads the rotation. */
  firstInProtoC?: boolean;
}[] = [
  {
    concept: 'VIP card open',
    customerNumber: '399999',
    hiddenInProtoC: true,
    name: 'Fenriz Nattgaard',
    status: 'open',
    address: { line1: 'Trandalsvegen 12', postalCode: '1890', city: 'Rakkestad' },
  },
  {
    concept: 'VIP card blocked',
    customerNumber: '400000',
    name: 'Varg Grimfjell',
    status: 'blocked',
    address: { line1: 'Svartskogsveien 1', postalCode: '5353', city: 'Straume' },
  },
  {
    concept: 'Address fields omitted',
    customerNumber: '400002',
    name: 'Grutle Jernbjørn',
    status: 'open',
  },
  {
    concept: 'All fields mandatory except Navn',
    customerNumber: '400001',
    name: 'Abbath Blodskjegg',
    status: 'open',
    address: { line1: 'Isfjellveien 66', postalCode: '5700', city: 'Voss' },
    allFieldsMandatory: true,
  },
  {
    /* Navn is now locked on every VIP card, so this is a second plain open card. */
    concept: 'Navn non-editable',
    customerNumber: '400003',
    hiddenInProtoC: true,
    name: 'Ihsahn Svartskov',
    status: 'open',
    address: { line1: 'Tronfjellgata 7', postalCode: '2400', city: 'Elverum' },
  },
  {
    /* The three-line Leveringsadresse is now the layout for every card in
       prototypes A and C, so this is simply a third plain open card. */
    concept: 'VIP card open (third address)',
    customerNumber: '400005',
    name: 'Gaahl Vindsval',
    status: 'open',
    firstInProtoC: true,
    // Comfortably above any sale total, so the first scan lands unblocked.
    fixedCreditLimit: 100000,
    address: { line1: 'Ravnåsveien 9', postalCode: '4630', city: 'Kristiansand' },
  },
  {
    /* Blocked, but resolvable at the till: the notice offers "remove items
       or remove card" instead of the usual hard/soft block copy, and the
       credit panel stays in its default (non-danger) styling — no red
       border, no "Over credit limit" line — since the notice already says
       what's wrong. A low fixed limit makes it easy to tip over in testing. */
    concept: 'Blocked — resolvable by removing items',
    customerNumber: '400006',
    name: 'Shagrath Dødsbann',
    status: 'blocked',
    address: { line1: 'Borghjemsgata 66', postalCode: '0562', city: 'Oslo' },
    blockedResolvableByRemovingItems: true,
    fixedCreditLimit: 500,
  },
];

/** Rotation cursor — module-level so it survives re-renders within a session. */
const vipScanCursors: Record<'A' | 'B' | 'C' | 'D' | 'X', number> = { A: 0, B: 0, C: 0, D: 0, X: 0 };

function generateFakeVipScan(flow: 'A' | 'B' | 'C' | 'D' | 'X'): { card: VipCardData; concept: string } {
  const concepts = flow === 'C'
    ? [...VIP_SCAN_CONCEPTS.filter(c => !c.hiddenInProtoC)].sort((a, b) => Number(!!b.firstInProtoC) - Number(!!a.firstInProtoC))
    : VIP_SCAN_CONCEPTS;
  const pool = concepts[vipScanCursors[flow] % concepts.length];
  vipScanCursors[flow] += 1;
  return {
    concept: pool.concept,
    card: {
      cardId:              `VIP-${pool.customerNumber}-${Math.floor(Math.random() * 90000) + 10000}`,
      customerId:          pool.customerNumber,
      customerName:        pool.name,
      status:              pool.status,
      // Deliberately includes low limits so Flow 2 (over limit) is easy to hit.
      creditLimit:         pool.fixedCreditLimit ?? pickRandom([2000, 10000, 50000]),
      projectRequired:     Math.random() > 0.5,
      requisitionRequired: pool.allFieldsMandatory ? true : Math.random() > 0.5,
      address:             pool.address,
      allFieldsMandatory:  pool.allFieldsMandatory,
      blockedResolvableByRemovingItems: pool.blockedResolvableByRemovingItems,
    },
  };
}

export function RootLayout() {
  return (
    <POSProvider>
      <RootLayoutInner />
    </POSProvider>
  );
}

function RootLayoutInner() {
  const navigate = useNavigate();
  /* Whether the customer modal's "Søk kundekort" panel is open. A ref, because
     the global shortcut handler reads it without re-binding on every toggle. */
  const cardScanPanelOpenRef = useRef(false);
  const handleCardScanPanelChange = useCallback((open: boolean) => {
    cardScanPanelOpenRef.current = open;
  }, []);
  const location = useLocation();
  const { activeModal, openModal, closeModal, isModalOpen } = useModalParams();
  const {
    switchUserFlow,
    setSwitchUserFlow,
    priceCheckLockConcept,
    setPriceCheckLockConcept,
    parkingConcept,
    setParkingConcept,
    resetSettings,
    showFlowIndicator,
    setShowFlowIndicator,
    erpScenario,
    scanCustomerCard,
  } = useSettings();

  const {
    addedItems,
    handleAddToSale,
    orderGroups,
    handlePickupOrder,
    handlePickupInvoices,
    handleAddAccountPayment,
    handleFetchExpedition,
    handleRemoveAddedItem,
    selectedCustomer,
    selectedProject,
    customerReference,
    handleCustomerConfirm,
    handleRemoveCustomer,
    inventorySearchValue,
    setInventorySearchValue,
    inventorySearchSubmitted,
    setInventorySearchSubmitted,
    currentUser,
    setCurrentUser,
    currentConfigItem,
    setCurrentConfigItem,
    pendingInventoryItems,
    setPendingInventoryItems,
    userSwitchToast,
    showUserSwitchNotification,
    userLogoutToast,
    showUserLogoutNotification,
    paymentTotals,
    resetPOS,
    clearCart,
    hasOrderItems,
    parkSale,
    parkedSales,
    restoreParkedSale,
    discardSale,
    setSelectedHovedordre,
    vipCard,
    setVipCard,
    pendingVipCard,
    setPendingVipCard,
    setVipAcknowledged,
    vipBlocked,
    vipCreditExceeded,
    markAllItemsRemoved,
    priceCheckCustomer,
    priceCheckProject,
    setPriceCheckCustomer,
    addPriceCheckItems,
    priceCheckItems,
    clearPriceCheck,
  } = usePOS();
  const { t } = useLanguage();

  const isPriceCheckMode = location.pathname === '/priskontroll';

  // "New sale" or "Restore sale" with items in the basket asks what to do with
  // the pending sale first.
  const [showSaleInProgress, setShowSaleInProgress] = useState(false);
  const [showParkedList, setShowParkedList] = useState(false);
  // Parking concepts B and C open parked sales as a centred modal; A keeps the header dropdown.
  const parkedAsModal = parkingConcept === 'B' || parkingConcept === 'C';
  // D is opened by its sidebar button via ?modal=parked, but shows as a dropdown 4px under that button group.
  const parkedFromSidebar = parkedAsModal || parkingConcept === 'D';
  const parkedAnchor = () => {
    const el = document.querySelector('[data-park-anchor]');
    if (!el) return undefined;
    const rect = el.getBoundingClientRect();
    return { top: rect.bottom + 4, right: window.innerWidth - rect.right };
  };
  const [pendingRestoreId, setPendingRestoreId] = useState<string | null>(null);
  const handleNewSaleClick = () => {
    if (hasOrderItems) setShowSaleInProgress(true);
    else navigate('/salg');
  };
  const handleParkClick = () => {
    parkSale();
    posToast.success(t('saleParkedToast'));
  };
  const restoreAndShow = (id: string) => {
    restoreParkedSale(id);
    posToast.success(t('saleRestoredToast'));
    setShowParkedList(false);
    if (isModalOpen('parked')) closeModal();
    navigate('/salg');
  };
  const handleRestoreClick = (id: string) => {
    if (hasOrderItems) {
      setPendingRestoreId(id);
      setShowSaleInProgress(true);
    } else {
      restoreAndShow(id);
    }
  };
  const finishPendingSale = (action: 'park' | 'delete') => {
    if (action === 'park') {
      parkSale();
      posToast.success(t('saleParkedToast'));
    } else {
      discardSale();
      posToast.success(t('saleDeletedToast'));
    }
    setShowSaleInProgress(false);
    if (pendingRestoreId) {
      restoreAndShow(pendingRestoreId);
      setPendingRestoreId(null);
    } else {
      navigate('/salg');
    }
  };
  const cancelPendingSale = () => {
    setShowSaleInProgress(false);
    setPendingRestoreId(null);
  };

  /* ── Mid-sale credit-exceeded (Aspect4 DK / Prototypes B & C) ────────────
     Open question 5 in docs/vip-card-spec.md: the overrun is discovered
     mid-sale, on the line that tips the total past the card's limit, so the
     cashier is stopped there rather than at the payment step. Edge-triggered:
     the effect only re-runs when the boolean itself flips, so dismissing it
     while still over the limit does not immediately re-open it, but dropping
     back under and crossing again does. */
  const [showVipCreditExceeded, setShowVipCreditExceeded] = useState(false);
  useEffect(() => {
    // Closes itself too once enough items are removed to get back under the limit.
    setShowVipCreditExceeded(vipCreditExceeded);
  }, [vipCreditExceeded]);

  /* ── Profile menu (standalone overlay) ───────────────────────────────── */
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [autoSwitchToUser, setAutoSwitchToUser] = useState<string | null>(null);

  /* ── Price check close guard (EBS-11361) ──────────────────────────────── */
  const [showPriceCheckCloseConfirm, setShowPriceCheckCloseConfirm] = useState(false);

  const handlePriceCheckClose = () => {
    if (priceCheckItems.length === 0) {
      navigate('/salg');
      return;
    }
    setShowPriceCheckCloseConfirm(true);
  };

  const confirmPriceCheckClose = () => {
    clearPriceCheck();
    setShowPriceCheckCloseConfirm(false);
    navigate('/salg');
  };

  /* ── Scanned card data (populated by Ctrl+- shortcut) ────────────────── */
  const [scannedCardData, setScannedCardData] = useState<ScannedCardData | null>(null);

  /* ── Scanned article data (populated by Ctrl+- when inventory modal is open) ── */
  const [scannedArticleData, setScannedArticleData] = useState<ScannedArticleData | null>(null);

  /* ── Keyboard shortcuts ──────────────────────────────────────────────── */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        // Aggressively prevent browser shortcuts
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        // Beep
        try {
          const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
          if (AudioContext) {
            const ctx = new AudioContext();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1500, ctx.currentTime);
            gain.gain.setValueAtTime(0.1, ctx.currentTime);
            osc.start();
            osc.stop(ctx.currentTime + 0.15);
          }
        } catch { /* silent */ }

        if (switchUserFlow === 'B') {
          openModal('switch-user');
          return false;
        }

        // Flow A and Flow C both use profile menu with auto-switch
        const allUsers = ['Per Gunnersen', 'Ole Gunnar Damstuen', 'Mari Kristine Gullerud', 'Lise Arntsen'];
        const otherUsers = allUsers.filter((u) => u !== currentUser);
        const randomUser = otherUsers[Math.floor(Math.random() * otherUsers.length)];
        setAutoSwitchToUser(randomUser);
        setShowProfileMenu(true);
        return false;
      }

      if ((e.metaKey || e.ctrlKey) && e.key === 'l') {
        e.preventDefault();
        showUserLogoutNotification(currentUser);
        setTimeout(() => navigate('/login'), 500);
      }

      // H → Reset everything and go to default page
      if (e.key === 'h' && !isInput && !e.metaKey && !e.ctrlKey && !e.altKey) {
        resetPOS();
        resetSettings();
        closeModal();
        setShowProfileMenu(false);
        setAutoSwitchToUser(null);
        navigate('/salg', { replace: true });
        prototypeToast('Reset complete', 'All state cleared, back to default page', { duration: 2000 });
      }

      // I → Toggle prototype/flow indicator
      if (e.key === 'i' && !isInput && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setShowFlowIndicator(!showFlowIndicator);
        prototypeToast(
          showFlowIndicator ? 'Flow indicator hidden' : 'Flow indicator shown',
          showFlowIndicator
            ? 'Prototype and flow info hidden from header'
            : 'Prototype and flow info visible in header',
          { duration: 2000 },
        );
      }

      // A, B, C → Switch prototype (user-switch flow + price-check lock, kept in sync)
      if (!isInput && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const key = e.key.toUpperCase();
        if (key === 'A' || key === 'B' || key === 'C' || key === 'D' || key === 'X') {
          const newFlow = key as 'A' | 'B' | 'C' | 'D' | 'X';
          setSwitchUserFlow(newFlow);
          setPriceCheckLockConcept(lockConceptForFlow(newFlow));
          setParkingConcept(parkingConceptForFlow(newFlow));
          prototypeToast(
            `Switched to Prototype ${newFlow}`,
            `${FLOW_DESCRIPTIONS[newFlow]}. ${PRICE_CHECK_LOCK_DESCRIPTIONS[newFlow]}.`,
          );
        }
      }

      // Ctrl+- → Simulate barcode scan (Aspect4)
      // Context-aware: inventory modal open → article scan, otherwise → customer card scan
      if (e.ctrlKey && e.key === '-') {
        e.preventDefault();
        e.stopPropagation();

        // Always play the scanner beep regardless of context
        playBarcodeBeep();

        if (activeModal === 'inventory' || activeModal === 'pricecheck-inventory') {
          // ── Fake article / product scan ──────────────────────────────────
          // Mock payload: ADAPTER GDE 16 PLUS FOR BORHAMMER (varenr 469650132)
          const mockArticle: ScannedArticleData = {
            varenr: '469650132',
            quantity: 1,
            barcode: 'EAN-4693651320001',
          };
          setScannedArticleData(mockArticle);
        } else {
          // ── Fake customer card scan ──────────────────────────────────────
          // Mock data returned by the Aspect4 card reader
          const mockCard = generateFakeCardScan();
          setScannedCardData(mockCard);
          openModal('customer');
        }
      }

      // Ctrl+< → Simulate a VIP card scan on Aspect4 DK. Prototypes A, B and C
      // share the scan, the card concepts and the modal; they differ only in
      // how a blocked card can be resolved (see blockedOverridable below).
      if (e.ctrlKey && e.key === '<') {
        e.preventDefault();
        e.stopPropagation();

        if (erpScenario !== 'Aspect4 DK' || (!isFlowA(switchUserFlow) && switchUserFlow !== 'C' && switchUserFlow !== 'B')) {
          prototypeToast(
            'Card scan unavailable',
            "Set ERP scenario to 'Aspect4 DK' and Prototype to 'A', 'B', 'C', 'D' or 'X' in Settings first",
            { duration: 3000 },
          );
          return;
        }

        /* The till is in card-scan state while a card is active, so a new card
           can only be scanned after the existing one is removed. */
        if (vipCard) {
          posToast.warning(t('vipCardAlreadyActiveToast'), 4000);
          return;
        }

        /* Prototype C only: the reader is "connected" to the Søk kundekort
           field, so the FIRST card can only land while that field is open.
           A and B keep the shortcut global. While a scanned card is still
           pending the panel is closed, so rescans go straight through and the
           card concepts can be rotated before confirming. */
        if (switchUserFlow === 'C' && !cardScanPanelOpenRef.current && !pendingVipCard) {
          prototypeToast(
            'Card search not open',
            scanCustomerCard
              ? 'Open the customer modal, trigger "Søk kundekort", then scan the VIP card'
              : "Turn on 'Skann kundekort' in Settings — Søk kundekort must be open to scan",
            { duration: 3000 },
          );
          return;
        }

        playBarcodeBeep();

        const { card, concept } = generateFakeVipScan(switchUserFlow);
        // A scan only proposes the card; it becomes the sale's VIP card on Confirm.
        setPendingVipCard(card);
        openModal('customer');
        prototypeToast(
          `VIP scan: ${concept}`,
          `${card.customerName} (${card.customerId}) — confirm, then remove the card to try the next concept`,
          { duration: 3000 },
        );
      }
    };

    // Use capture phase (true) to intercept the event before browser shortcuts
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [currentUser, switchUserFlow, setSwitchUserFlow, priceCheckLockConcept, setPriceCheckLockConcept, setParkingConcept, openModal, activeModal, showUserLogoutNotification, resetPOS, resetSettings, closeModal, navigate, showFlowIndicator, setShowFlowIndicator, erpScenario, scanCustomerCard, vipCard, setVipCard, pendingVipCard, setPendingVipCard, setVipAcknowledged, t]);

  /* ── Modals rendering (URL-addressable) ───────────���────────────────── */
  const renderModals = () => (
    <>
      {isModalOpen('customer') && (
        <CustomerSelectionModal
          onClose={() => { setPendingVipCard(null); closeModal(); }}
          onConfirm={(customer, project, reference) => {
            if (isPriceCheckMode) {
              setPriceCheckCustomer(customer, project);
            } else {
              handleCustomerConfirm(customer, project, reference);
              if (pendingVipCard) {
                setVipCard(pendingVipCard);
                setPendingVipCard(null);
                setVipAcknowledged(false);
              }
            }
            closeModal();
          }}
          isPriceCheckMode={isPriceCheckMode}
          scannedCardData={scannedCardData}
          onCardDataProcessed={() => setScannedCardData(null)}
          vipCard={pendingVipCard ?? vipCard}
          vipCardPending={!!pendingVipCard}
          saleTotal={paymentTotals.total}
          onVipRemoved={() => { setVipCard(null); posToast.success(t('vipCardRemovedToast')); }}
          onVipAcknowledged={() => setVipAcknowledged(true)}
          blockedOverridable={switchUserFlow === 'C'}
          stackedDeliveryAddress={isFlowA(switchUserFlow) || switchUserFlow === 'C'}
          onCardScanPanelChange={handleCardScanPanelChange}
          initialReference={isPriceCheckMode ? '' : customerReference}
          initialCustomer={isPriceCheckMode ? priceCheckCustomer : selectedCustomer}
          initialProject={isPriceCheckMode ? priceCheckProject : selectedProject}
        />
      )}

      {isModalOpen('pda') && (
        <PdaModal
          onClose={closeModal}
          onFetchExpedition={(data: any) => {
            handleFetchExpedition(data);
            closeModal();
          }}
        />
      )}

      <PickupModal
        isOpen={isModalOpen('pickup')}
        onClose={closeModal}
        onPickup={(orders: any) => {
          handlePickupOrder(orders);
          closeModal();
        }}
      />

      {isModalOpen('inventory') && (
        <InventorySearchModal
          onClose={() => {
            closeModal();
            setInventorySearchValue('');
          }}
          onAddItems={(items: any[]) => {
            const parsePriceAndUnit = (priceString: string) => {
              const match = priceString.match(/([\d,]+)\s*kr\s*\/\s*(\w+)/);
              if (match) {
                const price = parseFloat(match[1].replace(',', '.'));
                const unit = match[2];
                return { price, unit };
              }
              return { price: 0, unit: 'STK' };
            };

            items.forEach((item: any) => {
              const { price, unit } = parsePriceAndUnit(item.pris);
              handleAddToSale({
                name: item.varetekst,
                sku: item.varenr,
                price,
                priceInfo: { priceString: item.pris, numericPrice: price, formattedPrice: item.pris },
                quantity: 1,
                unit,
                discount: 0,
                total: price,
                smartPrice: price,
                pricingMethod: 'standard',
                state: 'normal' as OrderLineState,
              });
            });
            closeModal();
            setInventorySearchValue('');
          }}
          anchored
          query={inventorySearchSubmitted}
          onQueryChange={(v) => { setInventorySearchValue(v); setInventorySearchSubmitted(v); }}
          initialSearchValue={inventorySearchValue}
          scannedArticleData={scannedArticleData}
          onArticleDataProcessed={() => setScannedArticleData(null)}
        />
      )}

      {isModalOpen('pricecheck-inventory') && (
        <InventorySearchModal
          onClose={() => {
            closeModal();
            setInventorySearchValue('');
          }}
          onAddItems={(items: any[]) => {
            // Price check pricing: run each item through the same smart-pricing
            // rules as the sale, but scoped to the price-check customer/project
            // rather than the live sale's.
            const pricingCustomer = priceCheckCustomer
              ? { type: priceCheckCustomer.type, discount: priceCheckCustomer.discountRate }
              : undefined;

            items.forEach((item: any) => {
              const { price, unit } = parsePriceString(item.pris);
              const metadata = getMockItemMetadata(item.varenr);
              const smart = calculateSmartPrice(price, 1, pricingCustomer, undefined, metadata);
              const label = getItemLabels(metadata)[0];

              addPriceCheckItems([{
                name: item.varetekst,
                sku: item.varenr,
                price: smart.price,
                priceInfo: { priceString: item.pris, numericPrice: price, formattedPrice: item.pris },
                quantity: 1,
                unit,
                discount: smart.discount,
                total: smart.price * (1 - smart.discount / 100),
                smartPrice: smart.price,
                pricingMethod: smart.appliedRules.join(', ') || 'standard',
                state: 'normal' as OrderLineState,
                label,
              }]);
            });
            closeModal();
            setInventorySearchValue('');
          }}
          initialSearchValue={inventorySearchValue}
          scannedArticleData={scannedArticleData}
          onArticleDataProcessed={() => setScannedArticleData(null)}
        />
      )}

      {isModalOpen('config') && currentConfigItem && (
        <ItemConfigurationModal
          isOpen={true}
          itemName={currentConfigItem.name}
          itemCode={currentConfigItem.code}
          defaultPrice={currentConfigItem.price}
          availableUnits={[currentConfigItem.unit, 'STK', 'PK', 'M', 'M2']}
          defaultUnit={currentConfigItem.unit}
          onClose={() => {
            closeModal();
            setCurrentConfigItem(null);
            setPendingInventoryItems([]);
            setInventorySearchValue('');
          }}
          onConfirm={(configuredItem) => {
            const lineTotal = configuredItem.price * configuredItem.quantity;
            handleAddToSale({
              name: currentConfigItem.name,
              sku: currentConfigItem.code,
              price: configuredItem.price,
              priceInfo: {
                priceString: `${configuredItem.price} kr`,
                numericPrice: configuredItem.price,
                formattedPrice: `${configuredItem.price} kr`,
              },
              quantity: configuredItem.quantity,
              unit: configuredItem.unit,
              discount: configuredItem.discount || 0,
              total: lineTotal,
              smartPrice: configuredItem.price,
              pricingMethod: 'standard',
              state: 'normal' as OrderLineState,
            });
            closeModal();
            setCurrentConfigItem(null);
            setPendingInventoryItems([]);
            setInventorySearchValue('');
          }}
        />
      )}

      {isModalOpen('faktura') && (
        <FakturaModal onClose={closeModal} customer={selectedCustomer} onPickup={(invoices) => { handlePickupInvoices(invoices); closeModal(); }}
          accountPaymentTab={isFlowA(switchUserFlow)}
          choosePaymentWording={isFlowA(switchUserFlow)}
          accountPaymentSideBySide={switchUserFlow === 'B'}
          renamedTitle={switchUserFlow === 'C'}
          onAddAccountPayment={(amount) => { handleAddAccountPayment(amount); closeModal(); }}
        />
      )}

      {isModalOpen('account-payment') && switchUserFlow === 'C' && (
        <FakturaModal
          onClose={closeModal}
          customer={selectedCustomer}
          accountPaymentOnly
          onAddAccountPayment={(amount) => { handleAddAccountPayment(amount); closeModal(); }}
        />
      )}

      <HovedordreModal
        isOpen={isModalOpen('hovedordre')}
        onClose={closeModal}
        onSelect={(order) => {
          setSelectedHovedordre(order);
          closeModal();
        }}
      />

      <PaymentFlowModal
        isOpen={isModalOpen('payment')}
        onClose={closeModal}
        totalAmount={paymentTotals.total}
        onPaymentComplete={(payments: any) => {
          closeModal();
        }}
        onMenuClick={() => {}}
        isMenuOpen={false}
        onProfileClick={() => setShowProfileMenu(true)}
        isProfileOpen={showProfileMenu}
        currentUser={currentUser}
        vipBlocked={vipBlocked}
        vipCard={vipCard}
      />

      {/* ── Packing slip: signature → delivery note → sale completed ──────── */}
      <PackingSlipSignatureModal
        isOpen={isModalOpen('packing-slip-signature')}
        onClose={closeModal}
        onApprove={() => openModal('delivery-note')}
      />

      <DeliveryNoteModal
        isOpen={isModalOpen('delivery-note')}
        onClose={closeModal}
        onConfirm={() => {
          closeModal();
          clearCart();
          posToast.success(t('saleCompletedToast'), 3000);
        }}
      />

      <SwitchUserModalFlowB
        isOpen={isModalOpen('switch-user')}
        onClose={closeModal}
        currentUser={currentUser}
        onSwitchUser={(newUser: string) => {
          setCurrentUser(newUser);
          closeModal();
          showUserSwitchNotification(newUser);
        }}
      />
    </>
  );

  return (
    <div
      className="bg-background content-stretch flex flex-col isolate items-start relative w-full"
      style={{
        fontFamily: "'Montserrat', sans-serif",
        height: showFlowIndicator ? `calc(100vh - ${PROTOTYPE_BAR_HEIGHT}px)` : '100vh',
        marginTop: showFlowIndicator ? PROTOTYPE_BAR_HEIGHT : 0,
      }}
    >
      <PrototypeBar />

      {/* ── Shared Header ────────────────────────────────────────────────── */}
      <div id="app-header" className="content-stretch flex flex-col items-start relative shrink-0 w-full z-[3] [[data-fetch-orders-fullscreen]_&]:z-[60]">
        <HeaderWithMenu
          isPriceCheckMode={isPriceCheckMode}
          onPriceCheckClick={() => navigate('/priskontroll')}
          onPriceCheckClose={handlePriceCheckClose}
          currentUser={currentUser}
          onUserChange={setCurrentUser}
          onUserLogout={showUserLogoutNotification}
          onNewSaleClick={handleNewSaleClick}
          hideParking={parkedFromSidebar}
          parkedCount={parkedSales.length}
          canPark={hasOrderItems}
          isParkedListOpen={showParkedList}
          onParkClick={handleParkClick}
          onParkedListClick={() => setShowParkedList((o) => !o)}
          onPreviousPurchasesClick={() => navigate('/tidligere-kjop')}
        />
      </div>

      {/* ── Profile Menu Overlay ─────────────────────────────────────────── */}
      {showProfileMenu && (
        <>
          <div className="fixed bottom-0 left-0 right-0 top-[60px] z-40 [[data-fetch-orders-fullscreen]_&]:z-[60]" onClick={() => setShowProfileMenu(false)} />
          <div className="fixed right-[10px] top-[70px] z-50 [[data-fetch-orders-fullscreen]_&]:z-[70]">
            <ProfileBadge
              currentUser={currentUser}
              autoSwitchToUser={autoSwitchToUser}
              onUserChange={(username: string) => {
                setCurrentUser(username);
                setShowProfileMenu(false);
                setAutoSwitchToUser(null);
                showUserSwitchNotification(username);
              }}
            />
          </div>
        </>
      )}

      {/* ── Mid-sale credit limit exceeded (Aspect4 DK / Prototypes B & C) ───── */}
      {showVipCreditExceeded && vipCard && (
        <EgConfirmModal
          icon={AlertCircle}
          iconClassName="text-destructive"
          title={t('vipCreditExceededTitle')}
          primaryLabel={t('removeVipCard')}
          onPrimary={() => {
            setVipCard(null);
            setVipAcknowledged(false);
            setShowVipCreditExceeded(false);
            posToast.success(t('vipCardRemovedToast'));
          }}
          secondaryLabel={t('vipRemoveItems')}
          onSecondary={() => {
            markAllItemsRemoved();
            // The payment flow is a full-screen overlay, so leaving it open
            // would hide the struck-through lines the cashier just asked for.
            if (isModalOpen('payment')) closeModal();
            setShowVipCreditExceeded(false);
          }}
          onDismiss={() => setShowVipCreditExceeded(false)}
        >
          <p className="text-foreground" style={{ fontSize: 'var(--text-base)' }}>
            {t('vipCreditExceededBody')}
          </p>
          {/* The two figures behind the block, so the cashier can see how far over. */}
          <div className="flex flex-col gap-[6px]">
            <div className="flex justify-between gap-[20px]">
              <span className="text-muted-foreground" style={{ fontSize: 'var(--text-sm)' }}>{t('vipCreditLimit')}</span>
              <span className="text-foreground" style={{ fontSize: 'var(--text-sm)' }}>{formatAmount(vipCard.creditLimit)}</span>
            </div>
            <div className="flex justify-between gap-[20px]">
              <span className="text-muted-foreground" style={{ fontSize: 'var(--text-sm)' }}>{t('vipCreditUsed')}</span>
              <span style={{ fontSize: 'var(--text-sm)', color: 'var(--destructive)' }}>{formatAmount(paymentTotals.total)}</span>
            </div>
          </div>
        </EgConfirmModal>
      )}

      {/* ── Parked sales list ────────────────────────────────────────────── */}
      {(parkedFromSidebar ? isModalOpen('parked') : showParkedList) && parkedSales.length > 0 && (
        <ParkedSalesPanel
          variant={parkedAsModal ? 'modal' : 'dropdown'}
          sales={parkedSales}
          currentUser={currentUser}
          onRestore={handleRestoreClick}
          onClose={() => (parkedFromSidebar ? closeModal() : setShowParkedList(false))}
          anchor={parkingConcept === 'D' || parkingConcept === 'E' ? parkedAnchor() : undefined}
        />
      )}

      {/* ── New sale while a sale is in progress ─────────────────────────── */}
      {showSaleInProgress && (
        <SaleInProgressModal
          onPark={() => finishPendingSale('park')}
          onDelete={() => finishPendingSale('delete')}
          onCancel={cancelPendingSale}
        />
      )}

      {/* ── Price check close guard (EBS-11361) ──────────────────────────── */}
      {showPriceCheckCloseConfirm && (
        <EgConfirmModal
          icon={AlertCircle}
          iconClassName="text-destructive"
          title={t('closePriceCheckTitle')}
          primaryLabel={t('yesLabel')}
          onPrimary={confirmPriceCheckClose}
          secondaryLabel={t('noLabel')}
          onSecondary={() => setShowPriceCheckCloseConfirm(false)}
          onDismiss={() => setShowPriceCheckCloseConfirm(false)}
        >
          <p className="text-foreground" style={{ fontSize: 'var(--text-base)' }}>
            {t('closePriceCheckBody')} {priceCheckItems.length}{' '}
            {priceCheckItems.length === 1 ? t('itemSingular') : t('items')} {t('willNotBeAdded')}
          </p>
        </EgConfirmModal>
      )}

      {/* ── Page content ─────────────────────────────────────────────────── */}
      <Outlet />

      {/* ── URL-addressable modals ───────────────────────────────────────── */}
      {renderModals()}

      {/* ── Toasts ───────────────────────────────────────────────────────── */}
      {userSwitchToast.visible && (
        <div className="fixed bottom-[30px] right-[30px] z-[99999] min-w-[300px] animate-in slide-in-from-right-10 fade-in duration-300">
          <ToastParkertSalg username={userSwitchToast.username} />
        </div>
      )}
      {userLogoutToast.visible && (
        <div className="fixed bottom-[30px] right-[30px] z-[99999] min-w-[300px] animate-in slide-in-from-right-10 fade-in duration-300">
          <ToastLogoutSuccess username={userLogoutToast.username} />
        </div>
      )}

      <Toaster
        position="bottom-right"
        toastOptions={{
          style: { right: '30px', bottom: '30px', zIndex: 99999 },
          className: 'z-[99999]',
        }}
        offset={30}
      />
    </div>
  );
}