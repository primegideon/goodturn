"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: "light" | "dark" | "auto";
          callback?: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

interface TurnstileWidgetProps {
  resetKey?: number;
  onTokenChange: (token: string | null) => void;
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";

const AI_STUDIO_PREVIEW_HOST_RE =
  /^ais-(dev|pre)-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/i;

const NOOP_SUBSCRIBE = () => () => {};

export function isAiStudioPreviewHost(): boolean {
  if (typeof window === "undefined") return false;
  return AI_STUDIO_PREVIEW_HOST_RE.test(window.location.hostname);
}

export function hasTurnstileEnabled(): boolean {
  return Boolean(SITE_KEY) && !isAiStudioPreviewHost();
}

export function TurnstileWidget({
  resetKey = 0,
  onTokenChange,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onTokenChange);
  const canRender = useSyncExternalStore(
    NOOP_SUBSCRIBE,
    () => Boolean(SITE_KEY) && !isAiStudioPreviewHost(),
    () => false
  );

  useEffect(() => {
    onTokenRef.current = onTokenChange;
  }, [onTokenChange]);

  useEffect(() => {
    if (!canRender) return;
    let cancelled = false;

    function mountWidget() {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore stale widget id
        }
        widgetIdRef.current = null;
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: SITE_KEY,
        theme: "light",
        callback: (token: string) => onTokenRef.current(token),
        "expired-callback": () => onTokenRef.current(null),
        "error-callback": () => onTokenRef.current(null),
      });
    }

    if (window.turnstile) {
      mountWidget();
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]'
      );
      if (existingScript) {
        existingScript.addEventListener("load", mountWidget);
      } else {
        const script = document.createElement("script");
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.addEventListener("load", mountWidget);
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore unmount cleanup errors
        }
        widgetIdRef.current = null;
      }
    };
  }, [canRender, resetKey]);

  if (!canRender) {
    return null;
  }

  return (
    <div className="flex flex-col items-center pt-1">
      <div ref={containerRef} className="min-h-[65px]" />
    </div>
  );
}
