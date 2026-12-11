import { useCallback, useEffect, useRef, useState } from 'react';
import { useSettings } from '../contexts/SettingsContext';
import { buildShareURL, type SharedSettings } from '../utils/settingsUrl';
import { applyItemsToURL, getLiveSharedItems, getLiveSharedCustomer } from '../utils/sharedItems';
import { prototypeToast } from '../utils/prototypeDescriptions';

/**
 * Copies a share link encoding the current prototype settings.
 * `copyStatus` flashes for 2s after a click so callers can swap their label or
 * icon in place; the pink toast is what a collaborator sees in a screen share.
 * English-only, like the rest of this prototyping layer.
 */
export function useCopyShareLink() {
  const {
    switchUserFlow,
    erpScenario,
    paymentCase,
    unfinishedPaymentVersion,
    hovedordrePlacement,
    customerSearchConcept,
    priceCheckLockConcept,
    parkingConcept,
    fetchOrdersLayout,
    orderTypeDisplay,
    showFlowIndicator,
    allowCreateProject,
    allowCreateContactPerson,
    showExpiredProjectsToggle,
    showWarehouseTag,
    brandSyncEnabled,
    showPasswordOption,
    scanCustomerCard,
    twoFactorEnabled,
    showLoginButton,
    showTwoFactorButton,
    showForgotPassword,
  } = useSettings();

  const [copyStatus, setCopyStatus] = useState<'copied' | 'failed' | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const flashCopyStatus = (status: 'copied' | 'failed') => {
    setCopyStatus(status);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setCopyStatus(null), 2000);
  };

  /** The link for the current settings, without copying it. Jira feedback snapshots this before capture. */
  const getShareLink = () => {
    const settings: SharedSettings = {
      switchUserFlow,
      erpScenario,
      paymentCase,
      unfinishedPaymentVersion,
      hovedordrePlacement,
      customerSearchConcept,
      priceCheckLockConcept,
      parkingConcept,
      fetchOrdersLayout,
      orderTypeDisplay,
      showFlowIndicator,
      allowCreateProject,
      allowCreateContactPerson,
      showExpiredProjectsToggle,
      showWarehouseTag,
      brandSyncEnabled,
      showPasswordOption,
      scanCustomerCard,
      twoFactorEnabled,
      showLoginButton,
      showTwoFactorButton,
      showForgotPassword,
    };

    return applyItemsToURL(buildShareURL(settings), getLiveSharedItems(), getLiveSharedCustomer());
  };

  const copyShareLink = () => {
    navigator.clipboard.writeText(getShareLink()).then(
      () => {
        flashCopyStatus('copied');
        prototypeToast('Share link copied', 'Your current prototype settings are encoded in the URL');
      },
      () => {
        flashCopyStatus('failed');
        prototypeToast('Copy failed', 'Copy the URL from the address bar instead', { duration: 3000 });
      },
    );
  };

  return { copyStatus, copyShareLink, getShareLink };
}
