import React, { useCallback, useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

let supportsDisplayTransition: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (
    typeof window === 'undefined' ||
    !window.CSS?.supports?.('transition-behavior', 'allow-discrete') ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.CSS?.supports?.('overlay', 'auto')) &&
    canTransitionDisplay()
  );
}

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  hideCloseButton?: boolean;
  disableBackdropDismiss?: boolean;
}

export const ModalDialog: React.FC<ModalDialogProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-2xl',
  hideCloseButton = false,
  disableBackdropDismiss = false,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const closeAnimated = useCallback(async () => {
    const el = dialogRef.current;
    if (!el || !el.open) return;

    if (!supportsTopLayerExit()) {
      el.setAttribute('data-closing', '');
      const animations = el.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 400)),
        ]);
      }
      if (!el.hasAttribute('data-closing')) return;
      el.removeAttribute('data-closing');
    }

    el.close();
  }, []);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;

    if (open && !el.open) {
      el.removeAttribute('data-closing');
      el.showModal();
    } else if (!open && el.open) {
      void closeAnimated();
    }
  }, [open, closeAnimated]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;

    const handleCancel = (event: Event) => {
      if (disableBackdropDismiss) {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      void closeAnimated().then(onClose);
    };

    const handleClose = () => {
      el.removeAttribute('data-closing');
      onClose();
    };

    // Fallback light-dismiss for browsers without closedby="any" (e.g. Safari)
    const handleClick = (event: MouseEvent) => {
      if (disableBackdropDismiss) return;
      if ('closedBy' in HTMLDialogElement.prototype) return;
      if (event.target !== el) return;
      const rect = el.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) {
        void closeAnimated().then(onClose);
      }
    };

    el.addEventListener('cancel', handleCancel);
    el.addEventListener('close', handleClose);
    el.addEventListener('click', handleClick);
    return () => {
      el.removeEventListener('cancel', handleCancel);
      el.removeEventListener('close', handleClose);
      el.removeEventListener('click', handleClick);
    };
  }, [closeAnimated, disableBackdropDismiss, onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={`nb-dialog ${maxWidthClass}`}
      {...({ closedby: disableBackdropDismiss ? 'none' : 'any' } as Record<string, string>)}
    >
      <div
        className="flex flex-col overflow-hidden rounded-3xl border border-[#E5D5C3] bg-[#FDF9F2]/95 shadow-2xl backdrop-blur-md"
        style={{ maxHeight: 'min(calc(var(--nb-app-height, 100svh) * 0.88), 840px)' }}
      >
        <header className="flex items-center justify-between border-b border-[#EFE3D3] px-5 py-4">
          <div>
            <h2 id={titleId} className="text-lg font-bold tracking-wide text-[#4A3728] sm:text-xl">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#8A705C] sm:text-sm">{subtitle}</p>
            )}
          </div>
          {!hideCloseButton && (
            <button
              type="button"
              onClick={() => void closeAnimated().then(onClose)}
              aria-label="關閉視窗"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F3E7D8] text-[#5C4433] transition hover:bg-[#E7D4BE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97B34]"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">{children}</div>
      </div>
    </dialog>
  );
};
