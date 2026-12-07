import { useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { EgConfirmModal } from './EgConfirmModal';
import { PROTOTYPE_PINK } from '../utils/prototypeDescriptions';

/**
 * Address of the new, SSO-protected prototype. Set this before pushing.
 * While it still holds the placeholder, the notice stays hidden so the live
 * site never links to a dead address.
 */
export const NEW_PROTOTYPE_URL = 'https://ux-f8f4a0hrf3huetbd.westeurope-01.azurewebsites.net/wholesale/pos/fabri-proto-pos/salg';

/**
 * One-off notice for the public GitHub Pages copy. Shown on every fresh load,
 * including the login screen. "Stay" only closes it for this visit.
 */
export function OutdatedPrototypeModal() {
  const [open, setOpen] = useState(true);

  if (!open || NEW_PROTOTYPE_URL.startsWith('REPLACE_')) return null;

  const close = () => setOpen(false);

  // Same palette as the prototype settings panel (SettingsModal), so the notice
  // reads as part of the prototyping layer: dark brown surfaces, pink accent.
  // CSS variables inherit into the fixed-position modal below.
  const prototypeTheme = {
    '--card': '#1F1512',
    '--background': '#170F0D',
    '--muted': '#2C1F1A',
    '--muted-foreground': '#C9B7AF',
    '--foreground': '#F5EFEC',
    '--border': '#4A3830',
    '--primary': PROTOTYPE_PINK,
    '--primary-foreground': '#140D0B',
    fontFamily: "'Montserrat', sans-serif",
  } as React.CSSProperties;

  return (
    <div style={prototypeTheme} className="[&_button]:text-[var(--foreground)]">
      <EgConfirmModal
        icon={TriangleAlert}
        iconClassName="text-primary"
        title="This version is outdated"
        primaryLabel="Go to new version"
        onPrimary={() => {
          window.location.href = NEW_PROTOTYPE_URL;
        }}
        secondaryLabel="Stay on this version"
        onSecondary={close}
        onDismiss={close}
      >
        <p style={{ fontSize: 'var(--text-base)', color: 'var(--foreground)' }}>
          The prototype has moved to a new address behind sign-in. This copy is no longer updated and will stop working soon.
        </p>
      </EgConfirmModal>
    </div>
  );
}
