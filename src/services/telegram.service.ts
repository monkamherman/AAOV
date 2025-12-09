import axios from "axios";
import TelegramBot from "node-telegram-bot-api";
import log from "../utils/logger";

export interface TelegramMessage {
  chatId: number;
  userId: number;
  text: string;
  messageId: number;
  username?: string;
  firstName?: string;
}

export interface BotConfig {
  token: string;
  backendUrl: string;
}

export class TelegramService {
  private bot: TelegramBot;
  private backendUrl: string;

  constructor(config: BotConfig) {
    this.backendUrl = config.backendUrl;
    this.bot = new TelegramBot(config.token, { polling: true });

    this.setupEventHandlers();
    log.info("Service Telegram initialisé");
  }

  private setupEventHandlers() {
    this.bot.on("message", this.handleMessage.bind(this));
    this.bot.on("polling_error", this.handlePollingError.bind(this));
    this.bot.on("error", this.handleError.bind(this));
  }

  private async handleMessage(msg: any) {
    try {
      const telegramMessage: TelegramMessage = {
        chatId: msg.chat.id,
        userId: msg.from?.id,
        text: msg.text,
        messageId: msg.message_id,
        username: msg.from?.username,
        firstName: msg.from?.first_name,
      };

      log.info(`Message reçu de Telegram`, {
        userId: telegramMessage.userId,
        chatId: telegramMessage.chatId,
        textLength: telegramMessage.text?.length,
      });

      // Ignorer les messages sans texte (stickers, photos, etc.)
      if (!telegramMessage.text) {
        await this.sendMessage(
          telegramMessage.chatId,
          "❌ J'accepte uniquement les messages texte pour l'analyse."
        );
        return;
      }

      // Envoyer un message de traitement
      await this.sendMessage(telegramMessage.chatId, "⏳ Analyse en cours...");

      // Envoyer au backend pour traitement
      await this.sendToBackend(telegramMessage);
    } catch (error) {
      log.error("Erreur lors du traitement du message Telegram:", error);
    }
  }

  private async sendToBackend(message: TelegramMessage) {
    try {
      const response = await axios.post(
        `${this.backendUrl}/api/incidents/reports`,
        {
          userId: String(message.userId),
          source: "TELEGRAM",
          type: "TEXT",
          text: message.text,
          metadata: {
            chatId: message.chatId,
            platform: "telegram",
            lang: "fr",
            messageId: message.messageId,
            username: message.username,
            firstName: message.firstName,
          },
        },
        {
          timeout: 10000,
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      log.info(`Message envoyé au backend avec succès`, {
        incidentId: response.data.incidentId,
        status: response.data.status,
      });

      // Confirmer à l'utilisateur
      await this.sendMessage(
        message.chatId,
        `✅ *Analyse en cours*\n\n` +
          `🆔 ID: \`${response.data.incidentId}\`\n` +
          `📊 Statut: *${response.data.status}*\n\n` +
          `🔍 Résultats dans quelques secondes...`,
        { parse_mode: "Markdown" }
      );

      return response.data;
    } catch (error: any) {
      log.error("Erreur lors de l'envoi au backend:", {
        error: error?.response?.data || error.message,
        userId: message.userId,
      });

      // Informer l'utilisateur de l'erreur
      const errorMessage =
        error?.response?.data?.message ||
        error?.message ||
        "Erreur de communication avec le serveur";

      await this.sendMessage(
        message.chatId,
        `❌ *Erreur de traitement*\n\n` +
          `📝 Détails: ${errorMessage}\n\n` +
          `🔄 Veuillez réessayer plus tard.`,
        { parse_mode: "Markdown" }
      );

      throw error;
    }
  }

  async sendMessage(chatId: number, text: string, options?: any) {
    try {
      return await this.bot.sendMessage(chatId, text, options);
    } catch (error) {
      log.error(`Erreur envoi message Telegram (chatId: ${chatId}):`, error);
      throw error;
    }
  }

  private handlePollingError(error: Error) {
    log.error("Erreur de polling Telegram:", error);
  }

  private handleError(error: Error) {
    log.error("Erreur du bot Telegram:", error);
  }

  async start() {
    log.info("🤖 Démarrage du bot Telegram...");
    // Le bot démarre automatiquement avec polling: true
  }

  async stop() {
    log.info("🛑 Arrêt du bot Telegram...");
    await this.bot.stopPolling();
  }

  // Méthodes utilitaires
  async sendHealthCheck(chatId: number) {
    await this.sendMessage(
      chatId,
      "✅ *Bot opérationnel*\n\n" +
        "🔍 Analyse de texte disponible\n" +
        "📊 Rapports générés automatiquement\n" +
        "🚀 Service actif"
    );
  }

  async sendHelp(chatId: number) {
    await this.sendMessage(
      chatId,
      "*🤖 Bot d'Analyse AAOV*\n\n" +
        "📝 *Commandes disponibles:*\n" +
        "• Envoyer un texte pour l'analyser\n" +
        "• /help - Afficher cette aide\n" +
        "• /status - Vérifier l'état du bot\n\n" +
        "⚠️ Seuls les messages textes sont analysés"
    );
  }
}

// Instance singleton
let telegramService: TelegramService | null = null;

export const initializeTelegramBot = (): TelegramService => {
  if (!telegramService) {
    const config: BotConfig = {
      token: process.env.TELEGRAM_BOT_TOKEN || "",
      backendUrl: process.env.BACKEND_URL || "http://localhost:3000",
    };

    if (!config.token) {
      throw new Error(
        "TELEGRAM_BOT_TOKEN non défini dans les variables d'environnement"
      );
    }

    telegramService = new TelegramService(config);
  }

  return telegramService;
};

export const getTelegramService = (): TelegramService => {
  if (!telegramService) {
    throw new Error(
      "Service Telegram non initialisé. Appelez initializeTelegramBot() d'abord."
    );
  }
  return telegramService;
};
