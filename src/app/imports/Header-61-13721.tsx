import React, { useEffect, useRef, useState } from 'react';
import svgPaths from "./svg-xmty2pj7q1";
import { useSettings } from '../contexts/SettingsContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ERP_SCENARIOS, PAYMENT_CASES, PAYMENT_CASE_LABELS, lockConceptForFlow, parkingConceptForFlow } from '../utils/settingsUrl';
import { useCopyShareLink } from '../hooks/useCopyShareLink';
import { Copy, Check, Settings } from 'lucide-react';
import { BasketShoppingIcon } from '../components/BasketShoppingIcon';
import { JiraFeedbackButton } from '../components/JiraFeedbackButton';

function EgFabriLogoWhite1() {
  return (
    <img
      className="h-[40px] w-auto shrink-0"
      src={`${import.meta.env.BASE_URL}assets/EG-Fabri-Dashboard.svg`}
      alt="EG Fabri"
      data-name="EG-Fabri-logo-white 1"
    />
  );
}

function ChevronDown2({ isOpen, color = 'white' }: { isOpen?: boolean; color?: string }) {
  return (
    <div 
      className="h-[11.667px] relative shrink-0 w-[12.3px] transition-transform duration-200 ease-in-out" 
      data-name="Chevron Down 2"
      style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
    >
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 13 12">
        <g clipPath="url(#clip0_61_13745)" id="Chevron Down 2">
          <path d={svgPaths.p507f400} fill={color} id="Vector" />
        </g>
        <defs>
          <clipPath id="clip0_61_13745">
            <rect fill="white" height="11.6667" width="12.3005" />
          </clipPath>
        </defs>
      </svg>
    </div>
  );
}

function Frame32({ onClick, isOpen }: { onClick: () => void; isOpen?: boolean }) {
  const { t } = useLanguage();
  return (
    <button onClick={onClick} className="content-stretch flex gap-[6.477px] items-center relative shrink-0 cursor-pointer hover:opacity-80 transition-opacity">
      <p className="font-['Montserrat',sans-serif] font-semibold leading-[1.75] relative shrink-0 text-[14.805px] text-nowrap text-white whitespace-pre">{t('menu')}</p>
      <ChevronDown2 isOpen={isOpen} />
    </button>
  );
}

function Frame632({ onMenuClick, isMenuOpen, isDisabled }: { onMenuClick: () => void; isMenuOpen?: boolean; isDisabled?: boolean }) {
  return (
    <div className={`content-stretch flex gap-[30px] items-start relative shrink-0 transition-opacity ${isDisabled ? 'opacity-50 pointer-events-none' : ''}`}>
      <Frame32 onClick={onMenuClick} isOpen={isMenuOpen} />
    </div>
  );
}

function Frame633({ isDisabled, onNewSaleClick, onPreviousPurchasesClick }: { isDisabled?: boolean; onNewSaleClick?: () => void; onPreviousPurchasesClick?: () => void }) {
  const { t } = useLanguage();
  return (
    <div className={`content-stretch flex font-['Montserrat',sans-serif] font-normal gap-[30px] items-start leading-[1.75] relative shrink-0 text-[15px] text-center text-nowrap text-white whitespace-pre transition-opacity ${isDisabled ? 'opacity-50 pointer-events-none' : ''}`}>
      <button
        onClick={onNewSaleClick}
        className="relative shrink-0 bg-transparent border-none cursor-pointer p-0 text-white font-['Montserrat',sans-serif] font-normal leading-[1.75] text-[15px] text-center text-nowrap whitespace-pre hover:opacity-70 transition-opacity"
      >{t('newSale')}</button>
      <button
        onClick={onPreviousPurchasesClick}
        className="relative shrink-0 bg-transparent border-none cursor-pointer p-0 text-white font-['Montserrat',sans-serif] font-normal leading-[1.75] text-[15px] text-center text-nowrap whitespace-pre hover:opacity-70 transition-opacity"
      >{t('previousPurchases')}</button>
      <p className="relative shrink-0">{t('cashSettlement')}</p>
    </div>
  );
}

function Frame138({ onMenuClick, isMenuOpen, isPriceCheckMode, onNewSaleClick, onPreviousPurchasesClick }: { onMenuClick: () => void; isMenuOpen?: boolean; isPriceCheckMode?: boolean; onNewSaleClick?: () => void; onPreviousPurchasesClick?: () => void }) {
  return (
    <div className="content-stretch flex gap-[40px] items-center relative shrink-0">
      <EgFabriLogoWhite1 />
      <Frame632 onMenuClick={onMenuClick} isMenuOpen={isMenuOpen} isDisabled={isPriceCheckMode} />
      <Frame633 isDisabled={isPriceCheckMode} onNewSaleClick={onNewSaleClick} onPreviousPurchasesClick={onPreviousPurchasesClick} />
    </div>
  );
}

function UserIcon() {
  return (
    <div className="relative h-[16.689px] w-[13.563px] shrink-0" data-name="user icon">
      <div className="absolute inset-[-4.49%_-5.53%]">
        <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 16 19">
          <g id="user icon">
            <ellipse cx="7.50237" cy="4.64541" id="Ellipse 2" rx="3.66853" ry="3.89541" stroke="var(--stroke-0, white)" strokeWidth="1.5" />
            <path d={svgPaths.pbb1cae0} id="Ellipse 3" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeWidth="1.5" />
          </g>
        </svg>
      </div>
    </div>
  );
}

function Frame137({ onClick, isProfileOpen, currentUser }: { onClick: () => void; isProfileOpen?: boolean; currentUser?: string }) {
  const { switchUserFlow, setSwitchUserFlow, setPriceCheckLockConcept, setParkingConcept, showFlowIndicator, erpScenario, setErpScenario, paymentCase, setPaymentCase, openSettingsModal } = useSettings();
  const [isFlowMenuOpen, setIsFlowMenuOpen] = useState(false);
  const flowMenuRef = useRef<HTMLDivElement>(null);
  const [isErpMenuOpen, setIsErpMenuOpen] = useState(false);
  const erpMenuRef = useRef<HTMLDivElement>(null);
  const [isCaseMenuOpen, setIsCaseMenuOpen] = useState(false);
  const caseMenuRef = useRef<HTMLDivElement>(null);
  const { copyStatus, copyShareLink } = useCopyShareLink();

  // The ERP menu stays open until the user picks a scenario, toggles it, or
  // clicks outside it. Closing on mouse-leave made it vanish whenever the
  // pointer drifted off the pill, which is too fragile for a settings picker.
  // Capture phase so a stopPropagation elsewhere can't swallow the click.
  useEffect(() => {
    if (!isFlowMenuOpen) return;
    const closeOnOutsidePress = (e: MouseEvent) => {
      if (!flowMenuRef.current?.contains(e.target as Node)) setIsFlowMenuOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsidePress, true);
    return () => document.removeEventListener('mousedown', closeOnOutsidePress, true);
  }, [isFlowMenuOpen]);

  useEffect(() => {
    if (!isErpMenuOpen) return;
    const closeOnOutsidePress = (e: MouseEvent) => {
      if (!erpMenuRef.current?.contains(e.target as Node)) setIsErpMenuOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsidePress, true);
    return () => document.removeEventListener('mousedown', closeOnOutsidePress, true);
  }, [isErpMenuOpen]);

  useEffect(() => {
    if (!isCaseMenuOpen) return;
    const closeOnOutsidePress = (e: MouseEvent) => {
      if (!caseMenuRef.current?.contains(e.target as Node)) setIsCaseMenuOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsidePress, true);
    return () => document.removeEventListener('mousedown', closeOnOutsidePress, true);
  }, [isCaseMenuOpen]);

  return (
    <div className="content-stretch flex gap-[10px] items-center relative shrink-0">
      {showFlowIndicator && (
        <div className="flex items-center gap-2 relative" data-prototype-chrome>
          <div className="relative" ref={flowMenuRef}>
            <button
              type="button"
              onClick={() => setIsFlowMenuOpen(v => !v)}
              className="bg-white text-[#FF00FF] border border-[#FF00FF] text-[11px] font-semibold font-['Montserrat'] px-2 py-0.5 rounded-full flex items-center gap-1 cursor-pointer hover:opacity-80 transition-opacity"
              aria-haspopup="listbox"
              aria-expanded={isFlowMenuOpen}
            >
              Prototype {switchUserFlow}
              <ChevronDown2 isOpen={isFlowMenuOpen} color="#FF00FF" />
            </button>
            {isFlowMenuOpen && (
              <div
                role="listbox"
                className="absolute right-0 top-[calc(100%+6px)] z-[9999] bg-white rounded-[8px] shadow-lg p-2 flex flex-col gap-1.5 w-[220px]"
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
              <ChevronDown2 isOpen={isErpMenuOpen} />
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
              <ChevronDown2 isOpen={isCaseMenuOpen} />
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
              className="pointer-events-none absolute left-1/2 top-[calc(100%+8px)] z-[9999] -translate-x-1/2 whitespace-nowrap rounded-[6px] bg-[#FF00FF] text-white px-3 py-2 shadow-lg font-['Montserrat'] text-[12px] leading-[1.4] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
            >
              <div className="absolute -top-[5px] left-1/2 -translate-x-1/2 w-[10px] h-[10px] bg-[#FF00FF] rotate-45" />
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
      )}
      <button 
        onClick={onClick}
        className="h-[48px] bg-[#22222c] rounded-[5px] flex items-center px-[13px] gap-[10px] min-w-[163px] cursor-pointer hover:opacity-80 transition-opacity" 
        data-name="User menu button"
      >
        <UserIcon />
        <p className="font-['Montserrat',sans-serif] font-normal leading-[1.75] text-[12px] text-white whitespace-nowrap">
          {currentUser || 'Erik Wheeler'}
        </p>
        <div className="flex items-center justify-center size-[12px] ml-1">
          <div 
            className="flex-none transition-transform duration-200 ease-in-out"
            style={{ transform: isProfileOpen ? 'rotate(0deg)' : 'rotate(180deg)' }}
          >
            <div className="opacity-90 overflow-clip relative size-[12px]" data-name="Icon / Up">
              <div className="absolute left-0 size-[48px] top-0" data-name="Icon Plate" />
              <div className="absolute bottom-[19.5%] flex items-center justify-center left-0 right-0 top-[18.75%]">
                <div className="flex-none h-[8.645px] rotate-[180deg] w-[14px]">
                  <div className="relative size-full" data-name="Vector">
                    <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 12 8">
                      <path d={svgPaths.p3a351d00} fill="var(--fill-0, white)" id="Vector" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </button>
    </div>
  );
}

function Header({ onMenuClick, isMenuOpen, isPriceCheckMode, onProfileClick, isProfileOpen, currentUser, onNewSaleClick, onPreviousPurchasesClick }: { onMenuClick: () => void; isMenuOpen?: boolean; isPriceCheckMode?: boolean; onProfileClick: () => void; isProfileOpen?: boolean; currentUser?: string; onNewSaleClick?: () => void; onPreviousPurchasesClick?: () => void }) {
  return (
    <div className="bg-[#42424a] relative shrink-0 w-full" data-name="Header">
      <div className="flex flex-row items-center size-full">
        <div className="box-border content-stretch flex items-center justify-between px-[10px] py-[6px] relative w-full">
          <Frame138 onMenuClick={onMenuClick} isMenuOpen={isMenuOpen} isPriceCheckMode={isPriceCheckMode} onNewSaleClick={onNewSaleClick} onPreviousPurchasesClick={onPreviousPurchasesClick} />
          <Frame137 onClick={onProfileClick} isProfileOpen={isProfileOpen} currentUser={currentUser} />
        </div>
      </div>
    </div>
  );
}

function TextButton({ onClick }: { onClick: () => void }) {
  const { t } = useLanguage();
  return (
    <button onClick={onClick} className="box-border content-stretch cursor-pointer flex gap-[8px] h-[48px] items-center px-[9px] py-[6px] relative rounded-[5px] shrink-0 hover:bg-gray-50 transition-colors" data-name="Text button">
      <div className="overflow-clip relative shrink-0 size-[12px]" data-name="Icon / Search">
        <div className="absolute inset-[2.92%_2.94%_2.94%_2.92%]" data-name="Vector">
          <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 12 12">
            <path clipRule="evenodd" d={svgPaths.p1974d180} fill="var(--fill-0, #1A1B1F)" fillRule="evenodd" id="Vector" />
          </svg>
        </div>
      </div>
      <p className="font-['Montserrat',sans-serif] font-semibold leading-[1.75] relative shrink-0 text-[#22222c] text-[12px] text-nowrap uppercase whitespace-pre">{t('checkPriceButton')}</p>
    </button>
  );
}

function Button({ onClick, disabled, separate }: { onClick?: () => void; disabled?: boolean; separate?: boolean }) {
  const { t } = useLanguage();
  const round = separate ? 'rounded-[5px]' : 'rounded-bl-[5px] rounded-tl-[5px]';
  return (
    <button onClick={onClick} disabled={disabled} className={`bg-white box-border content-stretch flex ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:bg-gray-50'} gap-[8px] h-[40px] items-center overflow-visible px-[13px] py-[6px] relative ${round} shrink-0`} data-name="Button">
      <div aria-hidden="true" className={`absolute border border-[#d5d5d7] border-solid inset-0 pointer-events-none ${round}`} />
      <p className="font-['Montserrat',sans-serif] font-semibold leading-[1.75] relative shrink-0 text-[#090914] text-[13px] text-nowrap whitespace-pre">{t('parkSale')}</p>
    </button>
  );
}

function Frame145({ count }: { count: number }) {
  return (
    <div className={`${count > 0 ? 'bg-[#090914]' : 'bg-[#d5d5d7]'} box-border content-stretch flex items-center justify-center overflow-clip px-[7px] py-0 relative rounded-[100px] shrink-0 min-w-[22px]`}>
      <div className="flex flex-col font-['Montserrat',sans-serif] font-semibold justify-center leading-[0] relative shrink-0 text-[12px] text-center text-nowrap text-white">
        <p className="leading-[1.75] whitespace-pre">{count}</p>
      </div>
    </div>
  );
}

function IconDown({ active }: { active?: boolean }) {
  return (
    <div className="relative shrink-0 size-[12px]" data-name="Icon / Down">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 12 12">
        <g clipPath="url(#clip0_21_3255)" id="Icon / Down" opacity={active ? 1 : 0.4}>
          <g id="Icon Plate"></g>
          <path d={svgPaths.p396e8f80} fill="var(--fill-0, black)" id="Vector" />
        </g>
        <defs>
          <clipPath id="clip0_21_3255">
            <rect fill="white" height="12" width="12" />
          </clipPath>
        </defs>
      </svg>
    </div>
  );
}

function Button1({ count, isOpen, onClick }: { count: number; isOpen?: boolean; onClick?: () => void }) {
  const hasSales = count > 0;
  return (
    <button
      onClick={onClick}
      disabled={!hasSales}
      aria-expanded={isOpen}
      className={`${hasSales ? 'bg-white cursor-pointer hover:bg-gray-50' : 'bg-[#eae9e9] cursor-default'} box-border content-stretch flex gap-[8px] h-[40px] items-center px-[10px] py-[6px] relative rounded-br-[5px] rounded-tr-[5px] shrink-0 min-w-[62px]`}
      data-name="Button"
    >
      <div aria-hidden="true" className={`absolute border border-solid inset-0 pointer-events-none rounded-br-[5px] rounded-tr-[5px] ${isOpen ? 'border-[2px] border-[#0a8cf0]' : 'border-[#d5d5d7]'}`} />
      <Frame145 count={count} />
      <IconDown active={hasSales} />
    </button>
  );
}

function ParkedSalesButton({ count, isOpen, onClick }: { count: number; isOpen?: boolean; onClick?: () => void }) {
  const { t } = useLanguage();
  const hasSales = count > 0;
  return (
    <button
      onClick={onClick}
      disabled={!hasSales}
      aria-expanded={isOpen}
      className={`${hasSales ? 'bg-white cursor-pointer hover:bg-gray-50' : 'bg-[#eae9e9] cursor-default'} box-border content-stretch flex gap-[8px] h-[40px] items-center px-[13px] py-[6px] relative rounded-[5px] shrink-0`}
      data-name="Button"
      data-park-anchor
    >
      <div aria-hidden="true" className={`absolute border border-solid inset-0 pointer-events-none rounded-[5px] ${isOpen ? 'border-[2px] border-[#0a8cf0]' : 'border-[#d5d5d7]'}`} />
      <span className={hasSales ? 'text-[#090914]' : 'text-[#090914] opacity-50'}><BasketShoppingIcon size={14} /></span>
      <p className={`font-['Montserrat',sans-serif] font-semibold leading-[1.75] relative shrink-0 text-[#090914] text-[13px] text-nowrap whitespace-pre ${hasSales ? '' : 'opacity-50'}`}>{t('parkedSales')}</p>
      {hasSales && <Frame145 count={count} />}
      <IconDown active={hasSales} />
    </button>
  );
}

function TopMenu({ hideParking, onPriceCheckClick, parkedCount, canPark, isParkedListOpen, onParkClick, onParkedListClick }: { hideParking?: boolean; onPriceCheckClick: () => void; parkedCount: number; canPark?: boolean; isParkedListOpen?: boolean; onParkClick?: () => void; onParkedListClick?: () => void }) {
  const { parkingConcept } = useSettings();
  return (
    <div className="bg-white h-[60px] relative shadow-[2px_2px_4px_0px_rgba(107,107,114,0.06),3px_10px_15px_0px_rgba(107,107,114,0.06)] shrink-0 w-full [[data-fetch-orders-fullscreen]_&]:hidden" data-name="Top menu">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="box-border content-stretch flex h-[60px] items-center justify-between px-[20px] py-[8px] relative w-full [[data-previous-purchases-open]_&]:hidden">
          <TextButton onClick={onPriceCheckClick} />
          {!hideParking && (
            parkingConcept === 'E' ? (
              <div className="content-stretch flex gap-[10px] items-center relative shrink-0" data-name="Parker salg knapper">
                <Button separate onClick={onParkClick} disabled={!canPark} />
                <ParkedSalesButton count={parkedCount} isOpen={isParkedListOpen} onClick={onParkedListClick} />
              </div>
            ) : (
              <div className="content-stretch flex gap-[2px] items-center relative shrink-0" data-name="Parker salg knapp">
                <Button onClick={onParkClick} disabled={!canPark} />
                <Button1 count={parkedCount} isOpen={isParkedListOpen} onClick={onParkedListClick} />
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}

function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="box-border content-stretch cursor-pointer flex gap-[8px] items-center justify-center overflow-visible p-[8px] relative shrink-0 size-[48px] hover:opacity-80 transition-opacity" data-name="Close button">
      <div className="bg-[#e3e2e4] box-border content-stretch flex gap-[10px] items-center justify-center p-[8px] relative rounded-[13.5px] shrink-0 size-[27px]" data-name="Close">
        <div className="overflow-clip relative shrink-0 size-[10.8px]" data-name="Icon / Close">
          <div className="absolute inset-[2.94%_2.93%_2.95%_2.93%]" data-name="Vector">
            <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 11 11">
              <path clipRule="evenodd" d={svgPaths.p33b52100} fill="var(--fill-0, #1A1B1F)" fillRule="evenodd" id="Vector" />
            </svg>
          </div>
        </div>
      </div>
    </button>
  );
}

function Text({ paymentTitle, light }: { paymentTitle?: string; light?: boolean }) {
  const { t } = useLanguage();
  return (
    <div className="box-border content-stretch flex gap-[8px] h-[48px] items-center px-[9px] py-[6px] relative rounded-[5px] shrink-0" data-name="Text">
      <p className="font-['Montserrat',sans-serif] font-semibold leading-[1.2] relative shrink-0 text-[17px] text-nowrap whitespace-pre" style={{ color: light ? 'var(--color-foreground)' : '#fff' }}>{paymentTitle || t('priceCheckMode')}</p>
    </div>
  );
}

function CloseButtonAndText({ onClose, paymentTitle, light }: { onClose: () => void; paymentTitle?: string; light?: boolean }) {
  return (
    <div className="absolute content-stretch flex items-start left-[12px] top-[10px]" data-name="Close button and Text">
      <CloseButton onClick={onClose} />
      <Text paymentTitle={paymentTitle} light={light} />
    </div>
  );
}

function Frame({ onClose, paymentTitle, light }: { onClose: () => void; paymentTitle?: string; light?: boolean }) {
  return (
    <div className={`${light ? 'bg-white border-b border-[var(--color-border)]' : 'bg-[#282832]'} h-[68px] overflow-clip relative shadow-[2px_2px_4px_0px_rgba(126,126,126,0.06),3px_10px_15px_0px_rgba(126,126,126,0.06)] shrink-0 w-full`} data-name="Frame">
      <CloseButtonAndText onClose={onClose} paymentTitle={paymentTitle} light={light} />
    </div>
  );
}

export default function Header1({ hideParking, onMenuClick, isMenuOpen, onProfileClick, isProfileOpen, isPriceCheckMode, onPriceCheckClick, onPriceCheckClose, currentUser, isPaymentMode, paymentTitle, onPaymentClose, onNewSaleClick, onPreviousPurchasesClick, parkedCount = 0, canPark, isParkedListOpen, onParkClick, onParkedListClick }: { hideParking?: boolean; parkedCount?: number; canPark?: boolean; isParkedListOpen?: boolean; onParkClick?: () => void; onParkedListClick?: () => void; onMenuClick?: () => void; isMenuOpen?: boolean; onProfileClick?: () => void; isProfileOpen?: boolean; isPriceCheckMode?: boolean; onPriceCheckClick?: () => void; onPriceCheckClose?: () => void; currentUser?: string; isPaymentMode?: boolean; paymentTitle?: string; onPaymentClose?: () => void; onNewSaleClick?: () => void; onPreviousPurchasesClick?: () => void }) {
  return (
    <div className="content-stretch flex flex-col items-start relative w-full" data-name="Header">
      <Header 
        onMenuClick={() => onMenuClick?.()} 
        isMenuOpen={isMenuOpen}
        isPriceCheckMode={isPriceCheckMode || isPaymentMode}
        onProfileClick={() => onProfileClick?.()}
        isProfileOpen={isProfileOpen}
        currentUser={currentUser}
        onNewSaleClick={onNewSaleClick}
        onPreviousPurchasesClick={onPreviousPurchasesClick}
      />
      {!isPriceCheckMode && !isPaymentMode && <TopMenu hideParking={hideParking} onPriceCheckClick={() => onPriceCheckClick?.()} parkedCount={parkedCount} canPark={canPark} isParkedListOpen={isParkedListOpen} onParkClick={onParkClick} onParkedListClick={onParkedListClick} />}
      {isPriceCheckMode && (
        <div className="content-stretch flex flex-col gap-[10px] items-start relative shrink-0 w-full" data-name="Price check mode">
          <Frame onClose={() => onPriceCheckClose?.()} />
        </div>
      )}
      {isPaymentMode && (
        <div className="content-stretch flex flex-col gap-[10px] items-start relative shrink-0 w-full" data-name="Payment mode">
          <Frame onClose={() => onPaymentClose?.()} paymentTitle={paymentTitle} light />
        </div>
      )}
    </div>
  );
}