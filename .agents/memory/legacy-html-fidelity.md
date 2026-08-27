---
name: Legacy HTML fidelity
description: The original single-file classroom game is the source of truth for the current UI and behavior.
---

When exact fidelity is requested, keep the uploaded single-file HTML as the source of truth and avoid redesigning, renaming, or adding UI behavior unless the user explicitly asks.

**Why:** The user explicitly prefers the uploaded experience exactly as provided, with no extra or missing parts.

**How to apply:** Treat future changes as targeted fixes to the legacy flow; preserve its Turkish copy, storage keys, visual system, and inline interaction model.

The legacy file is intentionally executed as a classic global script so its inline event handlers continue to work. Protect that script from being appended twice during React/Vite hot reloads.

**Why:** Re-executing its top-level `let`/`const` declarations causes a browser syntax error and leaves the preview blank.

**How to apply:** Keep the one-time load guard in the React shell when changing the legacy source or its loader.