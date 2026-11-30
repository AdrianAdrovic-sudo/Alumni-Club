import { Router } from "express";
import { loginUser } from "../services/auth.service";
import { resetCheck, resetConfirm } from "../controllers/auth.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { detectLang, msg, isMessageKey } from "../utils/i18n";

const router = Router();

router.post("/login", async (req, res) => {
  const lang = detectLang(req.headers["accept-language"]);
  try {
    const { username, password } = req.body;
    const result = await loginUser(username, password);
    res.json(result);
  } catch (error: any) {
    // error.message je i18n ključ (npr. "auth.invalidCredentials")
    const key = error.message;
    const message = isMessageKey(key)
      ? msg(key, lang)
      : msg("auth.loginError", lang);
    res.status(401).json({ error: message });
  }
});

router.get("/verify", authenticate, (req, res) => {
  res.json({ valid: true, user: req.user });
});

router.post("/reset-check", resetCheck);
router.post("/reset-confirm", resetConfirm);

export default router;
