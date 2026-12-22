import { useId, useLayoutEffect, useRef } from 'react';
import Icon from './Icon.jsx';
import { Button } from './primitives.jsx';

const tabStops = 'a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]';

function containTab(event) {
  if (event.key !== 'Tab' || event.defaultPrevented) return;

  const dialog = event.currentTarget;
  const active = document.activeElement;
  const stops = Array.from(dialog.querySelectorAll(tabStops)).filter((element) => (
    element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length > 0
  ));
  const first = stops[0];
  const last = stops.at(-1);

  if (event.shiftKey && (active === first || !stops.includes(active))) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first?.focus();
  }
}

function tryFocus(element) {
  if (!element?.isConnected || element === document.body || element.matches(':disabled')
    || typeof element.focus !== 'function') {
    return false;
  }

  element.focus();
  return document.activeElement === element;
}

function restoreFocus(dialogRef, dialog, returnFocusRef, trigger) {
  const active = document.activeElement;
  if (dialogRef.current?.open
    || (active && active !== document.body && active !== trigger && !dialog.contains(active))) {
    return;
  }

  if (!tryFocus(returnFocusRef?.current) && !tryFocus(trigger)) {
    document.querySelector('main')?.focus();
  }
}

export default function Dialog({
  open,
  title,
  onClose,
  children,
  dismissLabel = 'Cancel',
  primaryAction,
  returnFocusRef,
}) {
  const dialogRef = useRef(null);
  const titleRef = useRef(null);
  const triggerRef = useRef(null);
  const titleId = useId();

  useLayoutEffect(() => {
    if (!open) return undefined;

    const dialog = dialogRef.current;
    const active = document.activeElement;
    if (!dialog.contains(active)) triggerRef.current = active;
    const trigger = triggerRef.current;
    dialog.showModal();
    titleRef.current.focus();

    return () => {
      if (dialog.open) dialog.close();
      queueMicrotask(() => restoreFocus(dialogRef, dialog, returnFocusRef, trigger));
    };
  }, [open, returnFocusRef]);

  function handleCancel(event) {
    event.preventDefault();
    onClose();
  }

  if (!open) return null;

  return (
    <dialog
      className="dialog"
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onKeyDown={containTab}
    >
      <div className="dialog-inner">
        <header className="row">
          <h2 className="dialog-title" id={titleId} ref={titleRef} tabIndex={-1}>{title}</h2>
          <Button variant="icon" aria-label="Close dialog" onClick={onClose}>
            <Icon name="close" />
          </Button>
        </header>
        {children}
        {(dismissLabel || primaryAction) && (
          <footer className="dialog-actions">
            {dismissLabel && <Button onClick={onClose}>{dismissLabel}</Button>}
            {primaryAction && (
              <Button
                variant="primary"
                disabled={primaryAction.disabled}
                form={primaryAction.form}
                type={primaryAction.form ? 'submit' : 'button'}
                onClick={primaryAction.onClick}
              >
                {primaryAction.label}
              </Button>
            )}
          </footer>
        )}
      </div>
    </dialog>
  );
}
