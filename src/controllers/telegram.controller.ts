import { Request, Response } from "express";
import { getTelegramService } from "../services/telegram.service";
import log from "../utils/logger";

// Webhook pour recevoir les messages du bot Telegram
export const telegramWebhook = async (req: Request, res: Response) => {
  try {
    log.info("Webhook Telegram reçu", {
      body: req.body,
      headers: req.headers,
    });

    // Valider que la requête vient de Telegram
    const telegramToken = req.headers["x-telegram-bot-api-secret-token"];
    if (
      !telegramToken ||
      telegramToken !== process.env.TELEGRAM_WEBHOOK_SECRET
    ) {
      log.warn("Tentative d'accès webhook non autorisée");
      return res.status(401).json({
        error: "Non autorisé",
      });
    }

    // Le traitement est fait par le service Telegram
    // Le webhook sert principalement à confirmer la réception
    res.status(200).json({
      status: "ok",
      message: "Webhook reçu",
    });
  } catch (error) {
    log.error("Erreur lors du traitement du webhook Telegram:", error);
    res.status(500).json({
      error: "Erreur interne du serveur",
    });
  }
};

// Endpoint de test pour le bot
export const testBotConnection = async (req: Request, res: Response) => {
  try {
    const telegramService = getTelegramService();

    // Envoyer un message de test
    const { chatId } = req.body;

    if (!chatId) {
      return res.status(400).json({
        error: "chatId requis",
      });
    }

    await telegramService.sendMessage(
      chatId,
      "✅ *Test de connexion réussi*\n\n" +
        "🤖 Le bot est opérationnel\n" +
        "📊 Prêt à analyser vos messages"
    );

    res.json({
      success: true,
      message: "Message de test envoyé",
    });
  } catch (error) {
    log.error("Erreur lors du test de connexion:", error);
    res.status(500).json({
      error: "Erreur lors du test",
    });
  }
};

// Endpoint pour envoyer des messages manuellement
export const sendMessage = async (req: Request, res: Response) => {
  try {
    const telegramService = getTelegramService();
    const { chatId, text, parseMode } = req.body;

    if (!chatId || !text) {
      return res.status(400).json({
        error: "chatId et text requis",
      });
    }

    await telegramService.sendMessage(chatId, text, {
      parse_mode: parseMode || "Markdown",
    });

    res.json({
      success: true,
      message: "Message envoyé avec succès",
    });
  } catch (error) {
    log.error("Erreur lors de l'envoi du message:", error);
    res.status(500).json({
      error: "Erreur lors de l'envoi",
    });
  }
};

// Endpoint de santé du service Telegram
export const telegramHealth = async (req: Request, res: Response) => {
  try {
    // Vérifier si le bot est initialisé
    const isInitialized = !!process.env.TELEGRAM_BOT_TOKEN;

    res.json({
      status: "healthy",
      bot: {
        token: isInitialized,
        backend: !!process.env.BACKEND_URL,
        initialized: isInitialized,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    log.error("Erreur lors du check de santé:", error);
    res.status(503).json({
      status: "unhealthy",
      error: error instanceof Error ? error.message : "Erreur inconnue",
    });
  }
};
