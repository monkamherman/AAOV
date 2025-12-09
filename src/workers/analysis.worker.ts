import { IncidentStatus } from "@prisma/client";
import { Worker } from "bullmq";
import IORedis from "ioredis";
import IncidentModel from "../models/incident.model";
import { detoxifyService } from "../services/detoxify.service";
import { TextAnalysisPayload } from "../services/queue.service";
import log from "../utils/logger";

// Configuration Redis pour le worker
const connection = new IORedis(
  process.env.REDIS_URL || "redis://localhost:6379",
  {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  }
);

// Worker pour l'analyse de texte
const textAnalysisWorker = new Worker(
  "analysis",
  async (job) => {
    const { incidentId, text, metadata } = job.data as TextAnalysisPayload;

    log.info(`Début de l'analyse de texte pour l'incident ${incidentId}`);

    try {
      // Vérifier la santé du service Detoxify
      const isHealthy = await detoxifyService.healthCheck();
      if (!isHealthy) {
        throw new Error("Service Detoxify non disponible");
      }

      // Appeler le service Detoxify
      const analysis = await detoxifyService.analyzeText({
        text,
        lang: metadata?.lang || "fr",
        traceId: incidentId,
      });

      // Calculer la sévérité basée sur le score de toxicité
      const toxicityScore = analysis.labels?.toxicity || 0;
      const severity = Math.round(toxicityScore * 100);

      // Générer les tags basés sur les seuils
      const tags = Object.keys(analysis.labels || {})
        .filter((key) => analysis.labels[key] >= 0.5)
        .map((key) => key.toLowerCase());

      // Ajouter des tags supplémentaires basés sur la sévérité
      if (severity >= 80) tags.push("critical", "urgent");
      else if (severity >= 60) tags.push("high-priority");
      else if (severity >= 40) tags.push("medium-priority");

      // Mettre à jour l'incident avec les résultats
      await IncidentModel.update(incidentId, {
        detectedModels: [
          {
            model: analysis.model_details?.name || "detoxify",
            score: toxicityScore,
          },
        ],
        tags: tags.length > 0 ? tags : ["analyzed"],
        severity,
        status: "REVIEWED" as IncidentStatus,
      });

      log.info(`Incident ${incidentId} mis à jour avec succès`, {
        severity,
        tags,
      });

      // Créer une preuve si le seuil critique est dépassé
      if (toxicityScore >= 0.9) {
        log.warn(
          `Création d'une preuve pour l'incident critique ${incidentId}`
        );
        // TODO: Implémenter la création de preuves avec PDF et signature blockchain
        // await createEvidence(incidentId, analysis);
      }

      return { success: true, incidentId, severity, tags };
    } catch (error) {
      log.error(`Erreur lors de l'analyse de l'incident ${incidentId}:`, error);

      // Mettre à jour l'incident avec le statut d'erreur
      await IncidentModel.update(incidentId, {
        status: "FAILED" as IncidentStatus,
        tags: ["analysis-failed"],
      });

      throw error;
    }
  },
  {
    connection,
    concurrency: 5, // Traiter 5 jobs en parallèle
  }
);

// Workers placeholders pour image et audio (à implémenter plus tard)
const imageAnalysisWorker = new Worker(
  "analysis",
  async (job) => {
    const { incidentId } = job.data;

    log.info(`Début de l'analyse d'image pour l'incident ${incidentId}`);

    // TODO: Implémenter l'analyse d'images avec un service externe
    // Pour le développement, on simule une analyse basique
    await new Promise((resolve) => setTimeout(resolve, 3000)); // Simulation

    await IncidentModel.update(incidentId, {
      detectedModels: [
        {
          model: "image-analyzer",
          score: 0.3,
        },
      ],
      tags: ["image-analyzed"],
      severity: 30,
      status: "REVIEWED" as IncidentStatus,
    });

    log.info(`Analyse d'image terminée pour l'incident ${incidentId}`);

    return { success: true, incidentId };
  },
  {
    connection,
    concurrency: 2,
  }
);

const audioAnalysisWorker = new Worker(
  "analysis",
  async (job) => {
    const { incidentId } = job.data;

    log.info(`Début de l'analyse audio pour l'incident ${incidentId}`);

    // TODO: Implémenter l'analyse audio avec un service externe
    // Pour le développement, on simule une analyse basique
    await new Promise((resolve) => setTimeout(resolve, 5000)); // Simulation

    await IncidentModel.update(incidentId, {
      detectedModels: [
        {
          model: "audio-analyzer",
          score: 0.4,
        },
      ],
      tags: ["audio-analyzed"],
      severity: 40,
      status: "REVIEWED" as IncidentStatus,
    });

    log.info(`Analyse audio terminée pour l'incident ${incidentId}`);

    return { success: true, incidentId };
  },
  {
    connection,
    concurrency: 1,
  }
);

// Gestion des événements du worker
textAnalysisWorker.on("completed", (job) => {
  if (job) log.info(`Job d'analyse de texte complété: ${job.id}`);
});

textAnalysisWorker.on("failed", (job, err) => {
  if (job) log.error(`Job d'analyse de texte échoué: ${job.id}`, err);
});

imageAnalysisWorker.on("completed", (job) => {
  if (job) log.info(`Job d'analyse d'image complété: ${job.id}`);
});

imageAnalysisWorker.on("failed", (job, err) => {
  if (job) log.error(`Job d'analyse d'image échoué: ${job.id}`, err);
});

audioAnalysisWorker.on("completed", (job) => {
  if (job) log.info(`Job d'analyse audio complété: ${job.id}`);
});

audioAnalysisWorker.on("failed", (job, err) => {
  if (job) log.error(`Job d'analyse audio échoué: ${job.id}`, err);
});

// Gestion de l'arrêt gracieux
process.on("SIGINT", async () => {
  log.info("Arrêt des workers...");
  await Promise.all([
    textAnalysisWorker.close(),
    imageAnalysisWorker.close(),
    audioAnalysisWorker.close(),
  ]);
  process.exit(0);
});

export { audioAnalysisWorker, imageAnalysisWorker, textAnalysisWorker };
