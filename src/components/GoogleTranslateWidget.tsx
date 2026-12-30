import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    googleTranslateElementInit?: () => void;
    google?: {
      translate?: {
        TranslateElement?: new (
          options: { pageLanguage: string; autoDisplay: boolean },
          elementId: string,
        ) => unknown;
      };
    };
  }
}

let googleTranslateScript: Promise<void> | undefined;

function clearGoogleTranslatePreference() {
  const expiredCookie = "googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  document.cookie = expiredCookie;

  const hostnameParts = window.location.hostname.split(".");
  for (let index = 0; index < hostnameParts.length - 1; index += 1) {
    const domain = hostnameParts.slice(index).join(".");
    document.cookie = `${expiredCookie}; domain=${domain}`;
  }
}

function loadGoogleTranslate(): Promise<void> {
  if (window.google?.translate?.TranslateElement) return Promise.resolve();
  if (googleTranslateScript) return googleTranslateScript;

  clearGoogleTranslatePreference();
  googleTranslateScript = new Promise((resolve, reject) => {
    window.googleTranslateElementInit = () => resolve();
    const script = document.createElement("script");
    script.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
    script.async = true;
    script.onerror = () => {
      googleTranslateScript = undefined;
      reject(new Error("Google Translate se nepodařilo načíst."));
    };
    document.head.appendChild(script);
  });

  return googleTranslateScript;
}

const GoogleTranslateWidget = ({ id }: { id: string }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    loadGoogleTranslate()
      .then(() => {
        if (cancelled || !containerRef.current) return;

        const constructor = window.google?.translate?.TranslateElement;
        if (!constructor) {
          setLoadError(true);
          return;
        }

        new constructor({ pageLanguage: "cs", autoDisplay: false }, id);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  return (
    <div className="google-translate-control">
      <div
        ref={containerRef}
        id={id}
        className="google-translate-widget"
        aria-label="Google Translate"
      />
      {loadError && (
        <span role="status" className="text-xs text-destructive">
          Google Translate se nepodařilo načíst.
        </span>
      )}
    </div>
  );
};

export default GoogleTranslateWidget;
