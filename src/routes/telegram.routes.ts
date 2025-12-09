import { Router } from "express";
import {
  sendMessage,
  telegramHealth,
  telegramWebhook,
  testBotConnection,
} from "../controllers/telegram.controller";

const router = Router();

// POST /api/telegram/webhook - Webhook pour recevoir les messages de Telegram
router.post("/webhook", telegramWebhook);

// POST /api/telegram/test - Tester la connexion avec le bot
router.post("/test", testBotConnection);

// POST /api/telegram/send - Envoyer un message via le bot
router.post("/send", sendMessage);

// GET /api/telegram/health - Vérifier l'état du service Telegram
router.get("/health", telegramHealth);

export default router;
