import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

const AccessibilityAnnouncerContext = createContext<((message: string) => void) | null>(null);

/**
 * A single, polite live region for deliberate, meaningful updates.
 * Callers decide what deserves an announcement; ordinary renders stay silent.
 */
export function AccessibilityAnnouncerProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const announce = useCallback((nextMessage: string) => {
    if (timer.current) clearTimeout(timer.current);
    setMessage("");
    timer.current = setTimeout(() => setMessage(nextMessage), 80);
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <AccessibilityAnnouncerContext.Provider value={announce}>
      {children}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {message}
      </div>
    </AccessibilityAnnouncerContext.Provider>
  );
}

export function useAccessibilityAnnouncer() {
  const announce = useContext(AccessibilityAnnouncerContext);
  return announce ?? (() => undefined);
}
