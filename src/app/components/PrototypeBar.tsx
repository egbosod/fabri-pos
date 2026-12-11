import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Copy, Check, Settings, ChevronDown } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';
import { ERP_SCENARIOS, PAYMENT_CASES, PAYMENT_CASE_LABELS, lockConceptForFlow, parkingConceptForFlow } from '../utils/settingsUrl';
import { useCopyShareLink } from '../hooks/useCopyShareLink';
import { JiraFeedbackButton } from './JiraFeedbackButton';

export const PROTOTYPE_BAR_HEIGHT = 44;

function Chev({ open }: { open?: boolean }) {
  return <ChevronDown size={14} strokeWidth={3} className="shrink-0 transition-transform duration-200" style={{ transform: open ? 'rotate(180deg)' : 'none' }} />;
}

/**
 * Prototype controls, separate from the product. Fixed above everything
 * (portaled to body, z above every modal) so the controls stay clickable
 * while a modal is open, e.g. to grab a screenshot or Jira feedback.
 * Toggled with the "i" hotkey (showFlowIndicator). Hidden during capture.
 */
export function PrototypeBar() {
  const { switchUserFlow, setSwitchUserFlow, setPriceCheckLockConcept, setParkingConcept, showFlowIndicator, erpScenario, setErpScenario, paymentCase, setPaymentCase, openSettingsModal } = useSettings();
  const [isFlowMenuOpen, setIsFlowMenuOpen] = useState(false);
  const flowMenuRef = useRef<HTMLDivElement>(null);
  const [isErpMenuOpen, setIsErpMenuOpen] = useState(false);
  const erpMenuRef = useRef<HTMLDivElement>(null);
  const [isCaseMenuOpen, setIsCaseMenuOpen] = useState(false);
  const caseMenuRef = useRef<HTMLDivElement>(null);
  const { copyStatus, copyShareLink } = useCopyShareLink();

  useEffect(() => {
    const open = isFlowMenuOpen || isErpMenuOpen || isCaseMenuOpen;
    if (!open) return;
    const closeOnOutsidePress = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!flowMenuRef.current?.contains(t)) setIsFlowMenuOpen(false);
      if (!erpMenuRef.current?.contains(t)) setIsErpMenuOpen(false);
      if (!caseMenuRef.current?.contains(t)) setIsCaseMenuOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsidePress, true);
    return () => document.removeEventListener('mousedown', closeOnOutsidePress, true);
  }, [isFlowMenuOpen, isErpMenuOpen, isCaseMenuOpen]);

  // Publish the bar height so full-screen overlays (modals) start below it instead of under it.
  useEffect(() => {
    if (!showFlowIndicator) return;
    document.documentElement.style.setProperty('--proto-bar-h', `${PROTOTYPE_BAR_HEIGHT}px`);
    document.documentElement.setAttribute('data-proto-bar', '');
    return () => {
      document.documentElement.style.setProperty('--proto-bar-h', '0px');
      document.documentElement.removeAttribute('data-proto-bar');
    };
  }, [showFlowIndicator]);

  if (!showFlowIndicator) return null;

  return createPortal(
    <div
      data-prototype-chrome
      className="fixed left-0 right-0 top-0 z-[100000] flex items-center justify-end px-[10px] bg-[#1F1512]"
      style={{ height: PROTOTYPE_BAR_HEIGHT }}
    >
      <div className="flex items-center gap-2 relative">
        <div className="relative" ref={flowMenuRef}>
          <button
            type="button"
            onClick={() => setIsFlowMenuOpen(v => !v)}
            className="bg-white text-[#FF00FF] border border-[#FF00FF] text-[11px] font-semibold font-['Montserrat'] px-2 py-0.5 rounded-full flex items-center gap-1 cursor-pointer hover:opacity-80 transition-opacity"
            aria-haspopup="listbox"
            aria-expanded={isFlowMenuOpen}
          >
            Prototype {switchUserFlow}
            <Chev open={isFlowMenuOpen} />
          </button>
          {isFlowMenuOpen && (
            <div
              role="listbox"
              className="absolute left-0 top-[calc(100%+6px)] z-[9999] bg-white rounded-[8px] shadow-lg p-2 flex flex-col gap-1.5 w-[220px]"
            >
              {(['A', 'B', 'C', 'D', 'X'] as const).map(flow => (
                <button
                  key={flow}
                  type="button"
                  role="option"
                  aria-selected={flow === switchUserFlow}
                  onClick={() => {
                    // Same pairing as the A/B/C keyboard shortcut.
                    setSwitchUserFlow(flow);
                    setPriceCheckLockConcept(lockConceptForFlow(flow));
                    setParkingConcept(parkingConceptForFlow(flow));
                    setIsFlowMenuOpen(false);
                  }}
                  className={`text-right text-[11px] font-semibold font-['Montserrat'] px-2 py-1 rounded-full cursor-pointer transition-colors ${
                    flow === switchUserFlow
                      ? 'bg-[#FF00FF] text-white'
                      : 'bg-[#f2f2f2] text-[#22222c] hover:bg-[#e5e5e5]'
                  }`}
                >
                  Prototype {flow}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="relative" ref={erpMenuRef}>
          <button
            type="button"
            onClick={() => setIsErpMenuOpen(v => !v)}
            className="bg-[#FF00FF] text-white text-[11px] font-semibold font-['Montserrat'] px-2 py-0.5 rounded-full flex items-center gap-1 cursor-pointer hover:opacity-80 transition-opacity"
            aria-haspopup="listbox"
            aria-expanded={isErpMenuOpen}
          >
            {erpScenario}
            <Chev open={isErpMenuOpen} />
          </button>
          {isErpMenuOpen && (
            <div
              role="listbox"
              className="absolute left-0 top-[calc(100%+6px)] z-[9999] bg-white rounded-[8px] shadow-lg p-2 flex flex-wrap gap-1.5 w-[220px]"
            >
              {ERP_SCENARIOS.map(scenario => (
                <button
                  key={scenario}
                  type="button"
                  role="option"
                  aria-selected={scenario === erpScenario}
                  onClick={() => {
                    setErpScenario(scenario);
                    setIsErpMenuOpen(false);
                  }}
                  className={`text-[11px] font-semibold font-['Montserrat'] px-2 py-1 rounded-full cursor-pointer transition-colors ${
                    scenario === erpScenario
                      ? 'bg-[#FF00FF] text-white'
                      : 'bg-[#f2f2f2] text-[#22222c] hover:bg-[#e5e5e5]'
                  }`}
                >
                  {scenario}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="relative" ref={caseMenuRef}>
          <button
            type="button"
            onClick={() => setIsCaseMenuOpen(v => !v)}
            className="bg-[#FF00FF] text-white text-[11px] font-semibold font-['Montserrat'] px-2 py-0.5 rounded-full flex items-center gap-1 cursor-pointer hover:opacity-80 transition-opacity"
            aria-haspopup="listbox"
            aria-expanded={isCaseMenuOpen}
            aria-label="Payment case"
          >
            Payment case: {paymentCase}
            <Chev open={isCaseMenuOpen} />
          </button>
          {isCaseMenuOpen && (
            <div
              role="listbox"
              className="absolute left-0 top-[calc(100%+6px)] z-[9999] bg-white rounded-[8px] shadow-lg p-2 flex flex-col gap-1.5 w-[240px]"
            >
              {PAYMENT_CASES.map(c => (
                <button
                  key={c}
                  type="button"
                  role="option"
                  aria-selected={c === paymentCase}
                  onClick={() => {
                    setPaymentCase(c);
                    setIsCaseMenuOpen(false);
                  }}
                  className={`text-left text-[11px] font-semibold font-['Montserrat'] px-2 py-1 rounded-full cursor-pointer transition-colors ${
                    c === paymentCase
                      ? 'bg-[#FF00FF] text-white'
                      : 'bg-[#f2f2f2] text-[#22222c] hover:bg-[#e5e5e5]'
                  }`}
                >
                  {PAYMENT_CASE_LABELS[c]}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="relative group">
          <button
            type="button"
            onClick={copyShareLink}
            className="bg-[#FF00FF] text-white w-[24px] h-[24px] rounded-full flex items-center justify-center cursor-pointer hover:opacity-80 transition-opacity"
            aria-label="Copy share link"
            aria-describedby="copy-share-link-tooltip"
          >
            {copyStatus === 'copied' ? <Check size={14} strokeWidth={3} /> : <Copy size={14} strokeWidth={3} />}
          </button>
          {/* Pink prototype tooltip, English-only like the pink toasts. Shown on hover and keyboard focus. */}
          <div
            id="copy-share-link-tooltip"
            role="tooltip"
            className="pointer-events-none absolute right-0 top-[calc(100%+8px)] z-[9999] whitespace-nowrap rounded-[6px] bg-[#FF00FF] text-white px-3 py-2 shadow-lg font-['Montserrat'] text-[12px] leading-[1.4] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
          >
            <div className="absolute -top-[5px] right-[7px] w-[10px] h-[10px] bg-[#FF00FF] rotate-45" />
            Prototype settings stored for receiver
          </div>
        </div>
        <JiraFeedbackButton />
        {/* Inverse of the copy button (white circle, pink icon) so the two read as different actions. */}
        <button
          type="button"
          onClick={openSettingsModal}
          className="bg-white text-[#FF00FF] w-[24px] h-[24px] rounded-full flex items-center justify-center cursor-pointer hover:opacity-80 transition-opacity"
          aria-label="Open prototype settings"
          title="Prototype settings"
        >
          <Settings size={14} strokeWidth={2.5} />
        </button>
      </div>
    </div>,
    document.body,
  );
}
