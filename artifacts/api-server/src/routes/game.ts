import { Router, type IRouter } from "express";

const router: IRouter = Router();
let activeGame: unknown = null;

router.get("/game", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({ game: activeGame });
});

router.put("/game", (req, res) => {
  const value = req.body?.value;
  if (typeof value !== "string") {
    res.status(400).json({ error: "A serialized game value is required." });
    return;
  }

  try {
    activeGame = JSON.parse(value);
  } catch {
    res.status(400).json({ error: "The game value must be valid JSON." });
    return;
  }

  res.setHeader("Cache-Control", "no-store");
  res.json({ ok: true });
});

router.delete("/game", (_req, res) => {
  activeGame = null;
  res.json({ ok: true });
});

export default router;