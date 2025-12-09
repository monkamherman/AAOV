import axios from "axios";
import log from "../utils/logger";

export interface DetoxifyRequest {
  text: string;
  lang?: string;
  traceId?: string;
}

export interface DetoxifyResponse {
  traceId?: string;
  labels: Record<string, number>;
  predicted_label: string;
  confidence: number;
  model_details?: {
    name: string;
    type: string;
  };
  version: string;
}

export class DetoxifyService {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeout: number;

  constructor() {
    this.baseUrl = process.env.DETOXIFY_URL || "http://localhost:8000";
    this.apiKey = process.env.DETOXIFY_API_KEY || "";
    this.timeout = 20000; // 20 secondes
  }

  async analyzeText(request: DetoxifyRequest): Promise<DetoxifyResponse> {
    try {
      log.info(
        `Envoi de l'analyse au service Detoxify (traceId: ${request.traceId})`
      );

      const response = await axios.post(
        `${this.baseUrl}/analyze/text`,
        {
          text: request.text,
          lang: request.lang || "fr",
          traceId: request.traceId,
        },
        {
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
          },
          timeout: this.timeout,
        }
      );

      const result = response.data;
      log.info(`Réponse reçue de Detoxify (traceId: ${request.traceId})`, {
        toxicity: result.labels?.toxicity,
        predicted: result.predicted_label,
      });

      return result;
    } catch (error) {
      log.error(
        `Erreur lors de l'appel au service Detoxify (traceId: ${request.traceId}):`,
        error
      );

      if (axios.isAxiosError(error)) {
        if (error.code === "ECONNREFUSED") {
          throw new Error("Service Detoxify indisponible");
        } else if (error.response?.status === 401) {
          throw new Error("Clé API Detoxify invalide");
        } else if (error.response?.status === 503) {
          throw new Error("Modèle Detoxify non disponible");
        } else if (error.code === "ECONNABORTED") {
          throw new Error("Timeout lors de l'analyse Detoxify");
        }
      }

      throw new Error("Échec de l'analyse Detoxify");
    }
  }

  async healthCheck(): Promise<boolean> {
    try {
      const response = await axios.get(`${this.baseUrl}/health`, {
        timeout: 5000,
      });

      return response.data.status === "healthy" && response.data.model_loaded;
    } catch (error) {
      log.error("Service Detoxify non disponible:", error);
      return false;
    }
  }

  async getModelInfo(): Promise<{
    name: string;
    version: string;
    description: string;
    labels: string[];
    language_support: string[];
    thresholds: Record<string, number>;
  }> {
    try {
      const response = await axios.get(`${this.baseUrl}/model/info`, {
        timeout: 5000,
      });

      return response.data;
    } catch (error) {
      log.error("Impossible d'obtenir les infos du modèle Detoxify:", error);
      throw new Error("Service Detoxify indisponible");
    }
  }
}

export const detoxifyService = new DetoxifyService();
