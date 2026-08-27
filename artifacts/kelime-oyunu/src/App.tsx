import { useEffect } from "react";
import legacyHtml from "@assets/Pasted--DOCTYPE-html-html-lang-tr-head-meta-charset-UTF-8-meta_1787734449211.txt?raw";

function App() {
  useEffect(() => {
    if ((window as unknown as { __kelimeLegacyLoaded?: boolean }).__kelimeLegacyLoaded) {
      return;
    }

    const parsed = new DOMParser().parseFromString(legacyHtml, "text/html");

    const storage = {
      get: async (key: string) => {
        if (key === "game") {
          try {
            const response = await fetch("/api/game", { cache: "no-store" });
            if (response.ok) {
              const payload = (await response.json()) as { game?: unknown };
              return payload.game ? { value: JSON.stringify(payload.game) } : null;
            }
          } catch {
            // Keep the local fallback available if the API is temporarily unavailable.
          }
        }
        const value = window.localStorage.getItem(`kelime-oyunu:${key}`);
        return value === null ? null : { value };
      },
      set: async (key: string, value: string) => {
        if (key === "game") {
          try {
            const response = await fetch("/api/game", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ value }),
            });
            if (response.ok) return;
          } catch {
            // The local fallback below keeps the single-browser mode usable.
          }
        }
        window.localStorage.setItem(`kelime-oyunu:${key}`, value);
      },
    };

    (window as unknown as { storage: typeof storage }).storage = storage;
    document.head.replaceChildren(
      ...Array.from(parsed.head.childNodes).map((node) =>
        document.importNode(node, true),
      ),
    );
    document.body.replaceChildren(
      ...Array.from(parsed.body.childNodes).map((node) =>
        document.importNode(node, true),
      ),
    );

    const script = document.body.querySelector("script");
    if (script?.textContent) {
      const executableScript = document.createElement("script");
      executableScript.textContent = script.textContent;
      document.body.appendChild(executableScript);
      (window as unknown as { __kelimeLegacyLoaded?: boolean }).__kelimeLegacyLoaded = true;
    }
  }, []);

  return null;
}

export default App;