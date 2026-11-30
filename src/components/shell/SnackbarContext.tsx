"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { toast } from "@yusufceng1z/ding-react";
import type { ShowToastOptions, ToastTone } from "@/components/shell/AppShellContext";

interface SnackbarContextValue {
  showToast: (
    message: string,
    tone?: ToastTone,
    options?: ShowToastOptions,
  ) => void;
  setModalOpen: (id: string, isOpen: boolean) => void;
}

const SnackbarContext = createContext<SnackbarContextValue | null>(null);

export function SnackbarProvider({ children }: { children: ReactNode }) {
  const showToast = useCallback(
    (message: string, tone: ToastTone = "default", options?: ShowToastOptions) => {
      const payload = {
        description: options?.description,
        duration:
          options?.duration ??
          (tone === "warning" ? 4500 : tone === "error" ? 6000 : undefined),
        action: options?.action,
      };

      switch (tone) {
        case "success":
          toast.success(message, payload);
          break;
        case "error":
          toast.error(message, payload);
          break;
        case "warning":
          toast.warning(message, payload);
          break;
        case "info":
        case "default":
        default:
          toast.info(message, payload);
          break;
      }
    },
    [],
  );

  // Kept as a no-op hook compatibility layer; Ding floating pills do not collide with layout or modals.
  const setModalOpen = useCallback((_id: string, _isOpen: boolean) => {}, []);

  const value = useMemo(
    () => ({ showToast, setModalOpen }),
    [showToast, setModalOpen],
  );

  return (
    <SnackbarContext.Provider value={value}>
      {children}
    </SnackbarContext.Provider>
  );
}

export function useSnackbar() {
  const ctx = useContext(SnackbarContext);
  if (!ctx) {
    throw new Error("useSnackbar must be used inside SnackbarProvider");
  }
  return ctx;
}

export function useModalPresence(_id: string, _isOpen: boolean) {
  // Retained for modal component compatibility; Ding floats cleanly above overlays.
}
