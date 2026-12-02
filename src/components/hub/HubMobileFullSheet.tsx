"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface HubMobileFullSheetProps {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  children: ReactNode;
}

/**
 * Mobile-only bottom sheet using native `<dialog>` that opens straight to
 * maximum height (`94dvh` via `.hub-mobile-sheet`) without intermediate drag steps.
 */
export function HubMobileFullSheet({
  open,
  onClose,
  ariaLabel,
  children,
}: HubMobileFullSheetProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    dialog.setAttribute("closedby", "any");

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleNativeClose = () => {
      onCloseRef.current();
    };
    dialog.addEventListener("close", handleNativeClose);

    // Progressive enhancement fallback where `closedby="any"` is unsupported (e.g., Safari)
    let cleanupOutside: (() => void) | undefined;
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const isOutside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };

      let pressedOutside = false;
      const handlePointerDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const handlePointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e) && dialog.open) {
          dialog.close();
        }
        pressedOutside = false;
      };

      dialog.addEventListener("pointerdown", handlePointerDown);
      dialog.addEventListener("pointerup", handlePointerUp);
      cleanupOutside = () => {
        dialog.removeEventListener("pointerdown", handlePointerDown);
        dialog.removeEventListener("pointerup", handlePointerUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleNativeClose);
      cleanupOutside?.();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-label={ariaLabel}
      className="hub-mobile-sheet md:hidden"
    >
      <div className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-t-[28px] bg-surface-container-lowest text-on-surface shadow-2xl">
        {/* Visual sheet grabber affordance (sheet opens straight at max height) */}
        <div
          aria-hidden="true"
          className="flex shrink-0 justify-center pb-1 pt-2.5"
        >
          <span className="h-1 w-9 rounded-full bg-outline-variant" />
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {open ? children : null}
        </div>
      </div>
    </dialog>
  );
}
