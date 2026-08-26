import { useEffect } from "react";
import legacyHtml from "@assets/Pasted--DOCTYPE-html-html-lang-tr-head-meta-charset-UTF-8-meta_1787734449211.txt?raw";

function App() {
  useEffect(() => {
    const parsed = new DOMParser().parseFromString(legacyHtml, "text/html");

    const storage = {
      get: async (key: string) => {
        const value = window.localStorage.getItem(`kelime-oyunu:${key}`);
        return value === null ? null : { value };
      },
      set: async (key: string, value: string) => {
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
    }
  }, []);

  return null;
}

export default App;