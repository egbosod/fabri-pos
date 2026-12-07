import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { useSettings } from '../contexts/SettingsContext';
import { X, RotateCcw, Check, CircleX, CircleAlert, CircleCheck, Undo2, Printer, CreditCard } from 'lucide-react';
import { posToast } from '../utils/posToast';
import { playCashDrawerSound } from '../utils/cashDrawerSound';
import svgPaths from "../imports/svg-cdeaem494j";
import { imgGroup } from "../imports/svg-95rba";
import Header from '../imports/Header-61-13721';
import svgPathsPayment from "../imports/svg-ll2p1tnd4y";
import { PaymentCompletedModal } from './PaymentCompletedModal';
import { OrderDiscountModal } from './OrderDiscountModal';
import type { VipCardData, PaymentEntry, PaymentMethod } from '../types/pos';


interface PaymentFlowModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalAmount: number;
  onPaymentComplete?: (payments: PaymentEntry[]) => void;
  onMenuClick?: () => void;
  isMenuOpen?: boolean;
  onProfileClick?: () => void;
  isProfileOpen?: boolean;
  currentUser?: string;
  /** True while a blocked, unacknowledged VIP card is attached to the sale (Flow 1) */
  vipBlocked?: boolean;
  /** VIP card (Aspect4 DK / Prototypes B & C) — forces the sale to a delivery note */
  vipCard?: VipCardData | null;
}

/** Undo icon from the live POS Reverse button (eg-icon "undo", viewBox 0 0 11 12). */
function UndoIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 11 12" fill="none" preserveAspectRatio="xMidYMid meet" focusable="false" aria-hidden="true">
      <path d="M0.34375 0.842834V4.28033H3.78125" stroke="currentColor" strokeWidth="0.6875" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.49994 11.1553C6.44537 11.1559 7.37276 10.8965 8.18071 10.4055C8.98866 9.91453 9.64606 9.21086 10.081 8.37143C10.516 7.53201 10.7119 6.58915 10.6471 5.64593C10.5824 4.70272 10.2595 3.79546 9.7139 3.02336C9.16828 2.25126 8.42087 1.64403 7.55341 1.26806C6.68594 0.8921 5.73181 0.761875 4.79532 0.891626C3.85883 1.02138 2.97604 1.40611 2.24347 2.00376C1.5109 2.60141 0.956747 3.38897 0.641602 4.28034" stroke="currentColor" strokeWidth="0.6875" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Fixed-width flex column in the payment cases; a plain fragment otherwise (Default layout untouched). */
function Slot({ on, className, children }: { on: boolean; className: string; children: React.ReactNode }) {
  return on ? <div className={`flex items-center shrink-0 ${className}`}>{children}</div> : <>{children}</>;
}

export function PaymentFlowModal({ isOpen, onClose, totalAmount: totalAmountProp, onPaymentComplete, onMenuClick, isMenuOpen, onProfileClick, isProfileOpen, currentUser, vipBlocked = false, vipCard = null }: PaymentFlowModalProps) {
  const { t } = useLanguage();
  const { paymentCase } = useSettings();
  // Partial payment works in whole kroner, so the split and the remaining amount add up on screen.
  const totalAmount = paymentCase === 'Partial payment' ? Math.round(totalAmountProp) : totalAmountProp;
  // Payment cases (prototype scenarios): cash also goes through a processing state, shown inline on the
  // payment row with spinner + Cancel, a start toast and the cash-drawer sound. Default is unchanged.
  const inCase = paymentCase !== 'Default';
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('card');
  const [inputAmount, setInputAmount] = useState('');
  // Sale payments live in settings context, so leaving and reopening the payment page keeps them.
  const { salePayments: payments, setSalePayments: setPayments } = useSettings();
  const [extraCashWithdrawal, setExtraCashWithdrawal] = useState(false);
  const [isPaymentCompleted, setIsPaymentCompleted] = useState(false);
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState(false);
  const [selectedPaymentId] = useState<string | null>(null); // Set by the order discount menu, hidden for now
  const [reverseTargetId, setReverseTargetId] = useState<string | null>(null);

  const remainingAmount = totalAmount - payments.filter(p => !p.reversed && (p.status ?? 'success') === 'success').reduce((sum, p) => sum + p.amount, 0);

  const hasProcessing = payments.some(p => p.status === 'processing' || p.reversing);
  const hasFailed = payments.some(p => p.status === 'failed');
  const hasCashPaid = payments.some(p => p.method === 'cash' && !p.reversed && (p.status ?? 'success') === 'success');
  const canComplete = remainingAmount <= 0 && !hasProcessing && !hasFailed && !vipBlocked && payments.some(p => !p.reversed);
  const cardAttempts = useRef(0);
  // Partial payment: card attempts count per sale, and each failure raises one sticky toast.
  const isPartial = paymentCase === 'Partial payment';
  const prevPaymentStatus = useRef<Record<string, string>>({});
  const reverseTimers = useRef<Record<string, number>>({});
  const hasPaymentsInPlace = payments.some(p => !p.reversed);
  const requestClose = () => {
    if (isPartial && hasPaymentsInPlace) {
      posToast.warning(t('partialBlockedLeave'));
      return;
    }
    onClose();
  };

  // A VIP card forces the sale to complete as a delivery/packing note
  // (docs/vip-card-spec.md). Disallowed tenders are hidden outright rather
  // than shown disabled.
  const deliveryNoteOnly = !!vipCard;
  const deliveryNoteReason = t('vipDeliveryNoteOnly');

  useEffect(() => {
    if (isOpen) {
      // Reset state when modal opens
      if (deliveryNoteOnly) {
        // Card active: no cash/card/vipps/klarna tender — completes as a
        // delivery note for the full amount instead.
        setSelectedMethod('deliveryNote');
        setPayments([{ id: 'delivery-note', method: 'deliveryNote', amount: totalAmount, methodLabel: t('deliveryNoteTender'), status: 'success' }]);
        setInputAmount('');
      } else {
        if (isPartial && payments.length > 0) {
          // Partial payment reopened with payments in place: continue with what is left.
          setSelectedMethod('card');
          setInputAmount(Math.round(remainingAmount).toString());
        } else if (isPartial) {
          // Partial payment: same split as the order window (60% cash paid, 40% card failed).
          const cashPart = Math.round(totalAmount * 0.6);
          setPayments([
            { id: 'seed-cash', method: 'cash', amount: cashPart, methodLabel: getPaymentMethodLabel('cash'), status: 'success' },
            { id: 'seed-card', method: 'card', amount: Math.max(0, totalAmount - cashPart), methodLabel: getPaymentMethodLabel('card'), status: 'failed', reference: 'BANKAXEPT - DUMMY-BO2-...' },
          ]);
          setSelectedMethod('card');
          setInputAmount(Math.max(0, totalAmount - cashPart).toString());
        } else if (paymentCase === 'PAY-CASH-02') {
          // Partial cash: stage the cash tab with less than the remaining amount.
          setSelectedMethod('cash');
          setInputAmount(Math.max(1, Math.round(totalAmount * 0.4)).toString());
          setPayments([]);
        } else {
          setSelectedMethod('card');
          setInputAmount(Math.round(remainingAmount).toString());
          setPayments([]);
        }
      }
      setExtraCashWithdrawal(false);
      setIsPaymentCompleted(false);
      setReverseTargetId(null);
      if (!isPartial) cardAttempts.current = 0;
    }
  }, [isOpen, deliveryNoteOnly, paymentCase]);

  // Partial payment: a card attempt that fails (processing -> failed) shows the sticky "Card Payment failed" toast.
  // The seeded failed card row is a starting state, so it has no previous status and gives no toast.
  useEffect(() => {
    if (!isPartial) return;
    payments.forEach(p => {
      const status = p.status ?? 'success';
      const prev = prevPaymentStatus.current[p.id];
      prevPaymentStatus.current[p.id] = status;
      if (status !== 'failed' || prev !== 'processing') return;
      const paid = payments.filter(x => !x.reversed && (x.status ?? 'success') === 'success').reduce((sum, x) => sum + x.amount, 0);
      const remaining = Math.max(0, totalAmount - paid);
      const text = t('partialCardFailedText').replace('{paid}', `${formatCurrency(paid)},-`).replace('{remaining}', `${formatCurrency(remaining)},-`);
      posToast.errorTitled(t('partialCardFailedTitle'), text);
    });
  }, [payments, isPartial, totalAmount, t]);

  useEffect(() => {
    // Update input amount when remaining amount changes
    if (remainingAmount > 0 && !inputAmount) {
      setInputAmount(Math.round(remainingAmount).toString());
    }
  }, [remainingAmount, payments.length]);

  // Add keyboard event listener
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Only handle keyboard input when modal is open
      if (!isOpen) return;
      // The reverse confirmation owns the keyboard while it is open.
      if (reverseTargetId) {
        if (event.key === 'Escape') { event.preventDefault(); setReverseTargetId(null); }
        return;
      }

      // Handle number keys (0-9)
      if (event.key >= '0' && event.key <= '9') {
        event.preventDefault();
        handleNumpadClick(event.key);
      }
      // Handle backspace
      else if (event.key === 'Backspace') {
        event.preventDefault();
        handleNumpadClick('backspace');
      }
      // Handle Escape to clear
      else if (event.key === 'Escape') {
        event.preventDefault();
        handleNumpadClick('C');
      }
      // Handle Enter to start payment
      else if (event.key === 'Enter') {
        event.preventDefault();
        handleStartPayment();
      }
    };

    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, inputAmount, selectedMethod, reverseTargetId]);

  if (!isOpen) return null;

  const formatCurrency = (amount: number) => {
    return (Math.round(amount) || 0).toLocaleString('no-NO');
  };
  // Payment cases: amounts with two decimals, as in the live POS (5 290,00).
  const formatDecimals = (amount: number) =>
    (Math.round(amount * 100) / 100 || 0).toLocaleString('no-NO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const getPaymentMethodLabel = (method: PaymentMethod): string => {
    switch (method) {
      case 'card': return t('card');
      case 'cash': return t('cash');
      case 'vipps': return t('vipps');
      case 'klarna': return t('klarna');
      case 'deliveryNote': return t('deliveryNoteTender');
      default: return '';
    }
  };

  const getPaymentTitle = () => {
    switch (selectedMethod) {
      case 'card': return t('paymentCard');
      case 'cash': return t('paymentCash');
      case 'vipps': return t('paymentVipps');
      case 'klarna': return t('paymentKlarna');
      case 'deliveryNote': return t('deliveryNoteTender');
      default: return t('paymentCard');
    }
  };

  const getAmountLabel = () => {
    if (selectedMethod === 'deliveryNote') return t('deliveryNoteTender');
    return selectedMethod === 'card' ? t('amountOnCard') : t('amountInCash');
  };

  const handleNumpadClick = (value: string) => {
    if (value === 'C') {
      setInputAmount('');
    } else if (value === 'backspace') {
      setInputAmount(prev => prev.slice(0, -1));
    } else {
      setInputAmount(prev => prev + value);
    }
  };

  const handleQuickAmount = (amount: number) => {
    const currentAmount = parseInt(inputAmount) || 0;
    setInputAmount((currentAmount + amount).toString());
  };

  /** Simulated terminal round trip. Every third card/Vipps/Klarna attempt fails, to show the failure state. */
  const runTerminal = (id: string) => {
    window.setTimeout(() => {
      cardAttempts.current += 1;
      const failed = cardAttempts.current % 3 === 0;
      setPayments(prev => prev.map(p => p.id === id && p.status === 'processing' ? { ...p, status: failed ? 'failed' : 'success' } : p));
    }, 2500);
  };

  const handleStartPayment = () => {
    if (!selectedMethod || hasProcessing) return;

    // Payment cases: nothing left to pay, so another payment on the same amount is rejected, not started.
    if (inCase && remainingAmount <= 0 && payments.some(p => !p.reversed && (p.status ?? 'success') === 'success')) {
      const title = selectedMethod === 'card' ? t('cardPaymentRejectedTitle') : selectedMethod === 'cash' ? t('cashPaymentRejectedTitle') : t('paymentRejectedTitle');
      posToast.infoTitled(title, t('noRemainingToPay'));
      return;
    }

    const amount = parseInt(inputAmount) || 0;
    if (amount <= 0) return;

    const id = Date.now().toString();
    const viaTerminal = selectedMethod !== 'cash';
    const processing = viaTerminal || inCase;
    const newPayment: PaymentEntry = {
      id,
      method: selectedMethod,
      amount,
      methodLabel: getPaymentMethodLabel(selectedMethod),
      status: processing ? 'processing' : 'success',
      reference: viaTerminal ? `BANKAXEPT - DUMMY-BO2-${id}` : undefined,
    };

    setPayments(prev => [...prev, newPayment]);
    setInputAmount('');
    if (inCase) posToast.success(t('paymentStartedToast'));
    if (viaTerminal) {
      runTerminal(id);
    } else if (processing) {
      // Cash in a payment case: short processing state, then it lands (cancel is possible meanwhile).
      window.setTimeout(() => {
        setPayments(prev => prev.map(p => p.id === id && p.status === 'processing' ? { ...p, status: 'success' } : p));
      }, 2000);
    }
  };

  const handleCancelPayment = (paymentId: string) => {
    setPayments(prev => prev.filter(p => p.id !== paymentId));
  };

  const handleRetryPayment = (paymentId: string) => {
    setPayments(prev => {
      // A retry never pays more than what is still open (other card payments may have covered part of it).
      const paid = prev.filter(x => !x.reversed && x.id !== paymentId && (x.status ?? 'success') === 'success').reduce((sum, x) => sum + x.amount, 0);
      const open = Math.max(0, totalAmount - paid);
      return prev.map(p => p.id === paymentId ? { ...p, status: 'processing', amount: Math.min(p.amount, open) } : p);
    });
    runTerminal(paymentId);
  };

  // Reverse: keeps the row, flags it reversed and restores the remaining amount.
  // Prototype-only — the order view is untouched.
  const handleReversePayment = (paymentId: string) => {
    setPayments(prev => prev.map(p => p.id === paymentId ? { ...p, reversed: true } : p));
  };

  // Payment cases: confirm in a modal, then the payment shows a reversing state (spinner) before it lands as reversed.
  const handleConfirmReverse = () => {
    const id = reverseTargetId;
    if (!id) return;
    setReverseTargetId(null);
    setPayments(prev => prev.map(p => p.id === id ? { ...p, reversing: true } : p));
    reverseTimers.current[id] = window.setTimeout(() => {
      setPayments(prev => prev.map(p => p.id === id && p.reversing ? { ...p, reversing: false, reversed: true } : p));
    }, 2000);
  };

  // Payment cases: cancelling a reversal in progress puts the payment back to its paid state.
  const handleCancelReversal = (paymentId: string) => {
    window.clearTimeout(reverseTimers.current[paymentId]);
    setPayments(prev => prev.map(p => p.id === paymentId && p.reversing ? { ...p, reversing: false } : p));
  };

  const handleConfirmPayment = () => {
    if (!canComplete) return;
    // PAY-FINISH-07: finishing always fails. Error toast, cashier stays on the payment page with Complete
    // still available, no retry-specific UI (as in the spec). Simulates the failure; does not resolve it.
    if (paymentCase === 'PAY-FINISH-07') {
      // Error toasts are sticky (showErrorNotification): stays until the cashier closes it.
      posToast.error(t('saleFinishFailed'), Infinity);
      return;
    }
    finalizeSale();
  };

  const finalizeSale = () => {
    setIsPaymentCompleted(true);
    if (isPartial) setPayments([]);
  };

  const handleApplyDiscount = (newAmount: number) => {
    if (selectedPaymentId) {
      setPayments(prevPayments => 
        prevPayments.map(payment => 
          payment.id === selectedPaymentId ? { ...payment, amount: newAmount } : payment
        )
      );
    }
  };

  const vatAmount = totalAmount * 0.25; // Assuming 25% VAT

  return (
    <div className="fixed inset-0 z-50 flex flex-col" style={{ backgroundColor: 'var(--color-background)' }}>
      {/* Header */}
      <Header 
        onMenuClick={onMenuClick || (() => {})}
        isMenuOpen={isMenuOpen}
        isPaymentMode={true}
        paymentTitle={getPaymentTitle()}
        onPaymentClose={requestClose}
        onProfileClick={onProfileClick || (() => {})}
        isProfileOpen={isProfileOpen}
        currentUser={currentUser}
      />

      {/* Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left content area */}
        <div className="flex-1 bg-card overflow-y-auto">
          <div className="p-[20px]">
            {/* Payment method selection */}
            {deliveryNoteOnly && (
              <>
                <p
                  className="mb-[12px]"
                  style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-sm)', color: 'var(--muted-foreground)' }}
                >
                  {deliveryNoteReason}
                </p>
                {/* Only tender available — the disallowed ones are not rendered at all */}
                <div className="flex gap-[12px] items-end mb-[20px] flex-wrap">
                  <div
                    className="flex flex-col items-center justify-center pb-[10px] pt-[20px] px-[20px] h-[110px] w-[120px] rounded-[var(--radius)]"
                    style={{
                      backgroundColor: 'var(--color-primary)',
                      border: '1.74px solid var(--color-primary)'
                    }}
                  >
                    <div className="mb-[-7px] relative shrink-0 size-[48px] flex items-center justify-center">
                      <svg className="size-[32px]" fill="none" viewBox="0 0 24 24">
                        <path
                          d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"
                          stroke="white"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path d="M14 3v5h5M9 13h6M9 17h4" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                    <p style={{ color: 'white', fontWeight: 'var(--font-weight-medium)' }}>
                      {t('deliveryNoteTender')}
                    </p>
                  </div>
                </div>
              </>
            )}
            {!deliveryNoteOnly && (
            <div className="flex gap-[12px] items-end mb-[20px] flex-wrap">
              {/* Card */}
              <button
                onClick={() => setSelectedMethod('card')}
                className="flex flex-col items-center justify-center pb-[14px] pt-[14px] px-[20px] gap-[12px] h-[110px] w-[120px] rounded-[var(--radius)] transition-all"
                style={{
                  backgroundColor: selectedMethod === 'card' ? 'var(--color-primary)' : 'var(--color-card)',
                  border: selectedMethod === 'card' ? '1.74px solid var(--color-primary)' : '1.74px solid var(--color-border)'
                }}
              >
                <div className="relative shrink-0 size-[48px]">
                  {selectedMethod === 'card' ? (
                    <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 48 48">
                      <rect fill="var(--color-primary)" height="48" rx="10" width="48" />
                      <path d={svgPaths.pba52600} stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" />
                    </svg>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <CreditCard size={42} strokeWidth={1.75} style={{ color: 'var(--color-secondary-foreground)' }} />
                    </div>
                  )}
                </div>
                <p style={{ 
                  color: selectedMethod === 'card' ? 'white' : 'var(--color-foreground)',
                  fontWeight: 'var(--font-weight-medium)'
                }}>
                  {t('card')}
                </p>
              </button>

              {/* Cash */}
              <button
                onClick={() => setSelectedMethod('cash')}
                className="flex flex-col items-center justify-center pb-[14px] pt-[14px] px-[20px] gap-[12px] h-[110px] w-[120px] rounded-[var(--radius)] transition-all"
                style={{
                  backgroundColor: selectedMethod === 'cash' ? 'var(--color-primary)' : 'var(--color-card)',
                  border: selectedMethod === 'cash' ? '1.74px solid var(--color-primary)' : '1.74px solid var(--color-border)'
                }}
              >
                <div className="h-[42px] w-[44px] mb-[0px]">
                  <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 35 35">
                    <path 
                      d={svgPaths.p1247000} 
                      stroke={selectedMethod === 'cash' ? 'white' : 'var(--color-secondary-foreground)'} 
                      strokeLinecap="round" 
                      strokeLinejoin="round" 
                      strokeWidth="2.1875" 
                    />
                    <path 
                      d={svgPaths.p2c2cd380} 
                      stroke={selectedMethod === 'cash' ? 'white' : 'var(--color-secondary-foreground)'} 
                      strokeLinecap="round" 
                      strokeLinejoin="round" 
                      strokeWidth="2.1875" 
                    />
                    <path 
                      d="M17.5 10.9377V7.65649" 
                      stroke={selectedMethod === 'cash' ? 'white' : 'var(--color-secondary-foreground)'} 
                      strokeLinecap="round" 
                      strokeLinejoin="round" 
                      strokeWidth="2.1875" 
                    />
                    <path 
                      d="M17.5 27.3441V24.0629" 
                      stroke={selectedMethod === 'cash' ? 'white' : 'var(--color-secondary-foreground)'} 
                      strokeLinecap="round" 
                      strokeLinejoin="round" 
                      strokeWidth="2.1875" 
                    />
                  </svg>
                </div>
                <p style={{ 
                  color: selectedMethod === 'cash' ? 'white' : 'var(--color-foreground)',
                  fontWeight: 'var(--font-weight-medium)'
                }}>
                  {t('cash')}
                </p>
              </button>

              {/* Vipps */}
              <button
                onClick={() => setSelectedMethod('vipps')}
                className="flex flex-col items-center justify-center pb-[14px] pt-[14px] px-[25px] gap-[12px] h-[110px] w-[120px] rounded-[var(--radius)] transition-all"
                style={{
                  backgroundColor: selectedMethod === 'vipps' ? 'var(--color-primary)' : 'var(--color-card)',
                  border: selectedMethod === 'vipps' ? '1.74px solid var(--color-primary)' : '1.471px solid var(--color-border)'
                }}
              >
                <div className="h-[41px] w-[62px]">
                  <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 43 29">
                    <path d={svgPaths.p393ba500} fill="#FF5B24" />
                    <path clipRule="evenodd" d={svgPaths.p1ec77580} fill="white" fillRule="evenodd" />
                  </svg>
                </div>
                <p style={{ 
                  color: selectedMethod === 'vipps' ? 'white' : 'var(--color-foreground)',
                  fontWeight: 'var(--font-weight-medium)'
                }}>
                  {t('vipps')}
                </p>
              </button>

              {/* Klarna */}
              <button
                onClick={() => setSelectedMethod('klarna')}
                className="flex flex-col items-center justify-center pb-[14px] pt-[14px] px-[25px] gap-[12px] h-[110px] w-[120px] rounded-[var(--radius)] transition-all"
                style={{
                  backgroundColor: selectedMethod === 'klarna' ? 'var(--color-primary)' : 'var(--color-card)',
                  border: selectedMethod === 'klarna' ? '1.74px solid var(--color-primary)' : '1.471px solid var(--color-border)'
                }}
              >
                <div className="h-[42px] w-[83px]">
                  <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 54.4444 27.2222">
                    <path clipRule="evenodd" d={svgPaths.p2f78ac80} fill="#FFB3C7" fillRule="evenodd" />
                    <path clipRule="evenodd" d={svgPaths.p33847600} fill="black" fillRule="evenodd" />
                    <path clipRule="evenodd" d={svgPaths.p92679b0} fill="black" fillRule="evenodd" />
                    <path clipRule="evenodd" d={svgPaths.p30c51600} fill="black" fillRule="evenodd" />
                    <path clipRule="evenodd" d={svgPaths.p1bd0cf80} fill="black" fillRule="evenodd" />
                    <path clipRule="evenodd" d={svgPaths.p14efbb00} fill="black" fillRule="evenodd" />
                    <path clipRule="evenodd" d={svgPaths.p2871300} fill="black" fillRule="evenodd" />
                    <path clipRule="evenodd" d={svgPaths.p2b3ae680} fill="black" fillRule="evenodd" />
                    <path clipRule="evenodd" d={svgPaths.p2ab01880} fill="black" fillRule="evenodd" />
                  </svg>
                </div>
                <p style={{ 
                  color: selectedMethod === 'klarna' ? 'white' : 'var(--color-foreground)',
                  fontWeight: 'var(--font-weight-medium)'
                }}>
                  {t('klarna')}
                </p>
              </button>

              {/* Show more button */}
              <button
                className="flex gap-[10px] h-[48px] items-center px-[15px] py-[5px] rounded-[var(--radius)] transition-opacity hover:opacity-80"
                style={{
                  backgroundColor: 'var(--color-card)',
                  border: '1px solid var(--color-border)'
                }}
              >
                <span style={{ fontWeight: 'var(--font-weight-semibold)' }}>{t('showMore')}</span>
                <svg className="h-[6.175px] w-[10px]" fill="none" preserveAspectRatio="none" viewBox="0 0 10 6.175">
                  <path d={svgPaths.p312e7240} fill="var(--color-foreground)" />
                </svg>
              </button>
            </div>
            )}

            {/* Extra cash withdrawal checkbox — hidden when no cash tender is allowed */}
            {!deliveryNoteOnly && (
            <div className="mb-[20px]">
              <div className="flex gap-[8px] items-center mb-[15px]">
                <button
                  onClick={() => setExtraCashWithdrawal(!extraCashWithdrawal)}
                  className="relative rounded-[var(--radius)] shrink-0 size-[24px] flex items-center justify-center transition-colors"
                  style={{ 
                    backgroundColor: extraCashWithdrawal ? 'var(--color-primary)' : 'var(--color-card)',
                    border: extraCashWithdrawal ? '1px solid var(--color-primary)' : '1px solid var(--color-border)'
                  }}
                >
                  {extraCashWithdrawal && (
                    <svg className="size-[16px]" fill="none" viewBox="0 0 16 16">
                      <path d="M13.3334 4L6.00002 11.3333L2.66669 8" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
                <label 
                  className="cursor-pointer"
                  style={{ fontSize: 'var(--text-base)' }}
                  onClick={() => setExtraCashWithdrawal(!extraCashWithdrawal)}
                >
                  {t('extraCashWithdrawal')}
                </label>
              </div>

              {/* Extra cash withdrawal input field */}
              {extraCashWithdrawal && (
                <div className="max-w-[388px]">
                  <label 
                    className="block mb-[8px]"
                    style={{ 
                      fontSize: 'var(--text-base)',
                      fontWeight: 'var(--font-weight-semibold)'
                    }}
                  >
                    {t('extraCashWithdrawal')}
                  </label>
                  <input
                    type="text"
                    placeholder={t('amountForWithdrawal')}
                    className="w-full h-[48px] px-[14px] py-[8px] rounded-[var(--radius)] bg-card transition-colors focus:outline-none"
                    style={{ 
                      border: '2px solid var(--color-border)',
                      fontSize: 'var(--text-base)'
                    }}
                    onFocus={(e) => e.target.style.borderColor = 'var(--color-ring)'}
                    onBlur={(e) => e.target.style.borderColor = 'var(--color-border)'}
                  />
                </div>
              )}
            </div>
            )}

            {/* Numpad section — hidden for delivery-note-only sales: the note
                always covers the full total, so there is nothing to key in */}
            {!deliveryNoteOnly && (
            <div 
              className="bg-background border rounded-[var(--radius)] p-[20px] max-w-[620px]"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <h4 className="mb-[10px]" style={{ letterSpacing: '0.5px' }}>{getAmountLabel()}</h4>

              {/* Input + Start payment on one row, numpad and quick amounts share rows below */}
              <div className="grid gap-x-[14px] gap-y-[14px]" style={{ gridTemplateColumns: 'repeat(3, 120px) 160px' }}>
                <div
                  className="bg-card flex gap-[10px] h-[48px] items-center px-[14px] py-[8px] rounded-[var(--radius)]"
                  style={{ gridColumn: '1 / span 3', border: '2px solid var(--color-ring)' }}
                >
                  <div className="flex-1 flex items-center">
                    <span style={{ fontWeight: 'var(--font-weight-semibold)', color: 'var(--color-secondary-foreground)' }}>
                      {inputAmount || '0'}
                    </span>
                    <div className="ml-[2px] w-[1px] h-[15px] bg-primary animate-pulse" />
                  </div>
                  <span style={{ fontSize: 'var(--text-sm)', fontWeight: 'var(--font-weight-semibold)', color: 'var(--color-muted-foreground)' }}>KR</span>
                </div>
                <button
                  onClick={handleStartPayment}
                  disabled={!inputAmount || parseInt(inputAmount) <= 0}
                  className="bg-primary text-primary-foreground h-[48px] px-[20px] rounded-[var(--radius)] hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ fontWeight: 'var(--font-weight-semibold)' }}
                >
                  {t('startPayment')}
                </button>

                {['1','2','3','4','5','6','7','8','9','C','0','backspace'].map((key, i) => (
                  <React.Fragment key={key}>
                    <button
                      onClick={() => handleNumpadClick(key)}
                      className="bg-card h-[48px] rounded-[var(--radius)] hover:bg-muted transition-colors flex items-center justify-center"
                      style={{ border: '1px solid var(--color-border)', fontWeight: 'var(--font-weight-semibold)', gridColumn: (i % 3) + 1 }}
                    >
                      {key === 'backspace' ? (
                        <svg className="h-[14.4px] w-[18px]" fill="none" preserveAspectRatio="none" viewBox="0 0 19.0909 15.4911">
                          <path d={svgPaths.p36765300} stroke="var(--color-foreground)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.09085" />
                          <path d={svgPaths.p3374740} stroke="var(--color-foreground)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.09085" />
                          <path d={svgPaths.p17633100} stroke="var(--color-foreground)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.09085" />
                        </svg>
                      ) : key}
                    </button>
                    {i % 3 === 2 && (
                      <button
                        onClick={() => handleQuickAmount([100, 200, 500, 1000][(i - 2) / 3])}
                        className="bg-card h-[48px] rounded-[var(--radius)] hover:bg-muted transition-colors"
                        style={{ border: '1px solid var(--color-border)', fontWeight: 'var(--font-weight-semibold)', gridColumn: 4 }}
                      >
                        + {[100, 200, 500, 1000][(i - 2) / 3]} ,-
                      </button>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
            )}
          </div>
        </div>

        {/* Right sidebar */}
        <div 
          className="w-[484px] shrink-0 p-[20px] border-l overflow-y-auto"
          style={{ 
            backgroundColor: 'var(--color-background)',
            borderColor: 'var(--color-border)'
          }}
        >
          <div 
            className="bg-card rounded-[var(--radius)] p-[15px]"
            style={{ boxShadow: 'var(--elevation-sm)' }}
          >
            {/* Top section: Total and Remaining */}
            <div className="grid grid-cols-[auto_1fr] gap-x-[16px] items-start mb-[15px] w-full">
              <div className="flex flex-col items-start">
                <p className="whitespace-nowrap" style={{ 
                  fontSize: '16px',
                  fontWeight: 'var(--font-weight-semibold)',
                  color: 'var(--color-secondary-foreground)'
                }}>
                  {t('totalToPay')}:
                </p>
                <div className="flex items-baseline" style={{ fontWeight: 'var(--font-weight-bold)' }}>
                  <span style={{ fontSize: '30px' }}>{formatCurrency(totalAmount)}</span>
                  <span style={{ fontSize: 'var(--text-2xl)' }}>,-</span>
                </div>
                <div className="flex flex-col whitespace-nowrap gap-[3px] mt-[12px]" style={{ fontSize: 'var(--text-sm)', color: 'var(--color-muted-foreground)' }}>
                  <p>({formatDecimals(totalAmount)})</p>
                  {/* 25% VAT included in the gross amount */}
                  <p>{t('includeVat')}: {formatDecimals(totalAmount * 0.2)}</p>
                </div>
              </div>
              <div className="flex flex-col items-start">
                <p className="whitespace-nowrap" style={{ 
                  fontSize: '16px',
                  fontWeight: 'var(--font-weight-semibold)',
                  color: 'var(--color-muted-foreground)'
                }}>
                  {t('remainingAmount')}:
                </p>
                <div className="flex items-baseline justify-end" style={{ 
                  fontWeight: 'var(--font-weight-medium)',
                  color: 'var(--color-muted-foreground)'
                }}>
                  <span style={{ fontSize: '30px' }}>{formatCurrency(remainingAmount)}</span>
                  <span style={{ fontSize: 'var(--text-2xl)' }}>,-</span>
                </div>
                <div className="mt-[12px]" style={{ fontSize: 'var(--text-sm)', color: 'var(--color-muted-foreground)' }}>
                  <p>({formatDecimals(Math.max(0, remainingAmount))})</p>
                </div>
              </div>
            </div>


            {/* Payment entries */}
            {payments.length > 0 && (
              <div className="flex flex-col w-full" style={{ borderTop: '1px solid var(--color-border)' }}>
                {payments.map(payment => {
                  const status = payment.status ?? 'success';
                  const locked = payment.id === 'delivery-note';
                  return (
                    <div key={payment.id} className={`flex items-center gap-x-[8px] w-full py-[12px]`} style={{ fontSize: inCase ? '16px' : 'var(--text-base)' }}>
                      {/* Payment cases: one horizontal line (label | amount | icon | action) at all times. The
                          label keeps a minimum width so it can never be squeezed under the amount. */}
                      <div className={inCase ? 'flex-1 min-w-[104px] flex flex-col' : 'flex-1 min-w-0 flex flex-col'}>
                        <span style={inCase && (status === 'processing' || payment.reversing) ? { textTransform: 'uppercase' } : undefined}>
                          {inCase && payment.reversing ? 'Reversing' : inCase && status === 'processing' ? 'Processing' : payment.methodLabel}
                        </span>
                        {payment.reference && !(inCase && (status === 'processing' || payment.reversing)) && (
                          <span className={inCase ? 'break-words' : 'break-all'} style={{ fontSize: 'var(--text-xs, 11px)', color: 'var(--color-muted-foreground)' }}>{payment.reference}</span>
                        )}
                        {status === 'failed' && (
                          <span style={{ fontSize: inCase ? '16px' : 'var(--text-sm)', color: 'var(--color-destructive)' }}>{t('paymentFailed')}</span>
                        )}
                      </div>
                      <Slot on={inCase} className="ml-auto gap-[8px]">
                      <span className={`shrink-0 whitespace-nowrap${inCase ? ' w-[78px] text-right' : ''}`} style={payment.reversed ? { color: 'var(--color-muted-foreground)' } : undefined}>
                        {inCase ? formatDecimals(payment.amount) : `${formatCurrency(payment.amount)} ,-`}
                      </span>

                      {/* Status icon — in the payment cases it sits in a fixed column so icons line up across rows */}
                      <Slot on={inCase} className="w-[34px] justify-center">
                        {status === 'success' && !payment.reversed && !payment.reversing && (
                          inCase
                            ? (
                              <div className="relative group flex items-center shrink-0" tabIndex={0} aria-label={t('paymentSucceeded')}>
                                <CircleCheck size={24} strokeWidth={1.5} className="shrink-0" style={{ color: 'var(--color-success, #3d9a50)' }} />
                                {/* Same tooltip as "Reversed" */}
                                <div
                                  role="tooltip"
                                  className="absolute bottom-[calc(100%+8px)] right-0 px-[14px] py-[8px] rounded-[var(--radius)] bg-card whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus:opacity-100 pointer-events-none transition-opacity z-10"
                                  style={{ border: '1.5px solid var(--color-foreground)', fontSize: 'var(--text-sm)', boxShadow: 'var(--elevation-sm)' }}
                                >
                                  {t('paymentSucceeded')}
                                </div>
                              </div>
                            )
                            : <Check size={18} className="shrink-0" style={{ color: 'var(--color-success, #3d9a50)' }} />
                        )}
                        {status === 'failed' && (
                          <CircleX size={18} className="shrink-0" style={{ color: 'var(--color-destructive)' }} />
                        )}
                        {payment.reversing && (
                          <div
                            className="size-[24px] shrink-0 rounded-full animate-spin"
                            style={{ border: '3px solid #CCE6FB', borderTopColor: 'var(--color-primary)' }}
                            role="progressbar"
                            aria-label="Reversing"
                          />
                        )}
                        {status === 'processing' && inCase && (
                          <div
                            className="size-[24px] shrink-0 rounded-full animate-spin"
                            style={{ border: '3px solid #CCE6FB', borderTopColor: 'var(--color-primary)' }}
                            role="progressbar"
                            aria-label={t('paymentOngoing')}
                          />
                        )}
                        {status === 'success' && payment.reversed && (
                          <div className="relative group flex items-center shrink-0" tabIndex={0} aria-label={t('reversed')}>
                            {inCase
                              ? <Undo2 size={24} strokeWidth={1.75} style={{ color: 'var(--color-primary)', transform: 'scaleY(-1)' }} />
                              : <RotateCcw size={16} style={{ color: 'var(--color-primary)', transform: 'scaleX(-1)' }} />}
                            <div
                              className="absolute bottom-[calc(100%+8px)] right-0 px-[14px] py-[8px] rounded-[var(--radius)] bg-card whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus:opacity-100 pointer-events-none transition-opacity"
                              style={{ border: '1.5px solid var(--color-foreground)', fontSize: 'var(--text-sm)', boxShadow: 'var(--elevation-sm)' }}
                            >
                              {t('reversed')}
                            </div>
                          </div>
                        )}
                      </Slot>

                      {/* Actions — fixed-width column in the payment cases, left aligned */}
                      <Slot on={inCase} className="w-[164px] gap-[8px]">
                        {payment.reversing && inCase && (
                          <button
                            onClick={() => handleCancelReversal(payment.id)}
                            className="flex gap-[8px] items-center shrink-0 h-[46px] px-[16px] rounded-[var(--radius)] bg-transparent hover:bg-[var(--color-muted)] focus-visible:bg-[var(--color-muted)] transition-colors"
                            style={{ color: 'var(--color-primary)', fontSize: '16px', fontWeight: 'var(--font-weight-semibold)', textTransform: 'uppercase' }}
                          >
                            <CircleAlert size={18} />
                            {t('cancel')}
                          </button>
                        )}
                        {status === 'processing' && inCase && (
                          <button
                            onClick={() => handleCancelPayment(payment.id)}
                            className="flex gap-[8px] items-center shrink-0 h-[46px] px-[16px] rounded-[var(--radius)] bg-transparent hover:bg-[var(--color-muted)] focus-visible:bg-[var(--color-muted)] transition-colors"
                            style={{ color: 'var(--color-primary)', fontSize: '16px', fontWeight: 'var(--font-weight-semibold)', textTransform: 'uppercase' }}
                          >
                            <CircleAlert size={18} />
                            {t('cancel')}
                          </button>
                        )}
                        {status === 'success' && !payment.reversed && !payment.reversing && !locked && (
                          <button
                            onClick={() => (inCase ? setReverseTargetId(payment.id) : handleReversePayment(payment.id))}
                            className={inCase
                              ? 'flex gap-[8px] items-center shrink-0 h-[46px] px-[16px] rounded-[var(--radius)] bg-transparent hover:bg-[var(--color-muted)] focus-visible:bg-[var(--color-muted)] transition-colors'
                              : 'flex gap-[6px] items-center shrink-0 hover:opacity-80 transition-opacity'}
                            style={inCase
                              ? { color: 'var(--color-primary)', fontSize: '16px', fontWeight: 'var(--font-weight-semibold)', textTransform: 'uppercase' }
                              : { color: 'var(--color-primary)', fontSize: 'var(--text-sm)', fontWeight: 'var(--font-weight-semibold)', textTransform: 'uppercase' }}
                          >
                            {inCase ? <UndoIcon size={18} /> : <RotateCcw size={14} />}
                            {t('reverse')}
                          </button>
                        )}
                        {status === 'failed' && (
                          <>
                            <button
                              onClick={() => handleRetryPayment(payment.id)}
                              className={inCase
                                ? 'flex gap-[8px] items-center shrink-0 h-[46px] px-[16px] rounded-[var(--radius)] bg-transparent hover:bg-[var(--color-muted)] focus-visible:bg-[var(--color-muted)] transition-colors'
                                : 'flex gap-[6px] items-center shrink-0 hover:opacity-80 transition-opacity'}
                              style={{ color: 'var(--color-primary)', fontSize: inCase ? '16px' : 'var(--text-sm)', fontWeight: 'var(--font-weight-semibold)', textTransform: 'uppercase' }}
                            >
                              <RotateCcw size={inCase ? 18 : 14} />
                              {t('retry')}
                            </button>
                            <button onClick={() => handleCancelPayment(payment.id)} aria-label={t('cancel')} className="shrink-0 hover:opacity-80">
                              <X size={14} />
                            </button>
                          </>
                        )}
                      </Slot>
                      </Slot>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Payment in progress — circle rotates, terminal instruction below */}
            {hasProcessing && !inCase && (
              <div className="flex flex-col gap-[6px] mt-[8px]">
                <div className="flex items-center justify-between gap-[16px]">
                  <div className="flex items-center gap-[12px]">
                    <div
                      className="size-[26px] shrink-0 rounded-full animate-spin"
                      style={{ border: '4px solid #CCE6FB', borderTopColor: 'var(--color-primary)' }}
                      role="progressbar"
                      aria-label={t('paymentOngoing')}
                    />
                    <span style={{ fontWeight: 'var(--font-weight-semibold)', fontStyle: 'italic', fontSize: 'var(--text-sm)', color: 'var(--color-secondary-foreground)' }}>
                      {t('paymentOngoing')}
                    </span>
                  </div>
                  <button
                    onClick={() => { const p = payments.find(x => x.status === 'processing'); if (p) handleCancelPayment(p.id); }}
                    className="bg-card h-[40px] px-[16px] rounded-[var(--radius)] hover:opacity-80 transition-opacity"
                    style={{ border: '1px solid var(--color-border)', fontWeight: 'var(--font-weight-semibold)', fontSize: 'var(--text-sm)' }}
                  >
                    {t('cancel')}
                  </button>
                </div>
                <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-muted-foreground)' }}>{t('followTerminal')}</span>
              </div>
            )}

            {/* Blocked VIP card — reuses the existing inline info text pattern,
                in the orange "warning" theme (not red/destructive error). */}
            {vipBlocked && (
              <p
                className="mt-[10px] text-center"
                style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-sm)', color: 'var(--Orange-Orange-60, #E66F04)', lineHeight: 1.6 }}
              >
                {t('vipCannotFinalize')}
              </p>
            )}
          </div>

          {/* Open cash drawer + Complete — below the card, as in the live POS */}
          {canComplete && (
            <div className="flex gap-[12px] mt-[20px] flex-wrap">
              {hasCashPaid && (
                <button
                  onClick={() => { if (inCase) playCashDrawerSound(); posToast.info('Cash drawer opened'); }}
                  className="bg-card h-[48px] px-[20px] rounded-[var(--radius)] hover:bg-muted transition-colors"
                  style={{ border: '1px solid var(--color-border)', fontWeight: 'var(--font-weight-semibold)' }}
                >
                  {t('openCashDrawer')}
                </button>
              )}
              <button
                onClick={handleConfirmPayment}
                className="bg-primary text-primary-foreground h-[48px] px-[24px] rounded-[var(--radius)] hover:opacity-90 transition-opacity"
                style={{ fontWeight: 'var(--font-weight-semibold)' }}
              >
                {t('completeSale')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Reverse confirmation (payment cases) */}
      {reverseTargetId && (() => {
        const target = payments.find(p => p.id === reverseTargetId);
        if (!target) return null;
        const title = target.method === 'card' ? t('reverseCardPaymentTitle') : target.method === 'cash' ? t('reverseCashPaymentTitle') : t('reversePaymentTitle');
        return (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.4)' }} onClick={() => setReverseTargetId(null)}>
            <div
              role="dialog"
              aria-modal="true"
              aria-label={title}
              onClick={e => e.stopPropagation()}
              className="bg-card overflow-hidden"
              style={{ width: 490, maxWidth: 'calc(100vw - 32px)', borderRadius: 'var(--radius)', boxShadow: 'var(--elevation-lg, 0 10px 30px rgba(0,0,0,0.25))' }}
            >
              <div className="flex items-center gap-[16px] px-[24px] pt-[28px] pb-[22px]">
                <Printer size={34} strokeWidth={1.75} />
                <h2 style={{ fontSize: 'var(--text-xl, 24px)', fontWeight: 'var(--font-weight-bold, 700)' }}>{title}</h2>
              </div>
              <div className="flex items-center justify-center py-[40px]" style={{ background: 'var(--color-muted)' }}>
                <span style={{ fontSize: 'var(--text-xl, 24px)', fontWeight: 'var(--font-weight-bold, 700)', color: 'var(--color-success, #3d9a50)' }}>
                  {Math.round(target.amount).toLocaleString('no-NO')},00
                </span>
              </div>
              <div className="flex gap-[12px] px-[24px] py-[22px]">
                <button
                  onClick={handleConfirmReverse}
                  className="bg-primary text-primary-foreground h-[48px] px-[24px] rounded-[var(--radius)] hover:opacity-90 transition-opacity"
                  style={{ fontWeight: 'var(--font-weight-semibold)' }}
                >
                  {t('reverse')}
                </button>
                <button
                  onClick={() => setReverseTargetId(null)}
                  className="bg-card h-[48px] px-[24px] rounded-[var(--radius)] hover:bg-muted transition-colors"
                  style={{ border: '1px solid var(--color-border)', fontWeight: 'var(--font-weight-semibold)' }}
                >
                  {t('cancel')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Payment completed modal */}
      {isPaymentCompleted && (
        <PaymentCompletedModal
          isOpen={isPaymentCompleted}
          onConfirm={() => {
            setIsPaymentCompleted(false);
            onClose();
          }}
          totalAmount={totalAmount}
          payments={payments}
        />
      )}

      {/* Order discount modal */}
      {isDiscountModalOpen && selectedPaymentId && (() => {
        const selectedPayment = payments.find(p => p.id === selectedPaymentId);
        return selectedPayment ? (
          <OrderDiscountModal
            isOpen={isDiscountModalOpen}
            onClose={() => setIsDiscountModalOpen(false)}
            onApply={handleApplyDiscount}
            currentAmount={selectedPayment.amount}
            paymentId={selectedPayment.id}
          />
        ) : null;
      })()}
    </div>
  );
}