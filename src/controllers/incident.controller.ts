import { IncidentStatus, MediaType, Source } from "@prisma/client";
import { Request, Response } from "express";
import IncidentModel from "../models/incident.model";
import { enqueueTextAnalysis } from "../services/queue.service";
import log from "../utils/logger";

/**
 * Créer un report d'incident (pour bot Telegram et autres sources)
 * POST /api/incidents/reports
 */
export const createReport = async (req: Request, res: Response) => {
  try {
    const { userId, source, type, text, metadata } = req.body;

    // Validation des entrées
    if (!userId || !source || !type) {
      return res.status(400).json({
        message: "Champs obligatoires manquants: userId, source, type",
      });
    }

    if (type === "TEXT" && !text) {
      return res.status(400).json({
        message: "Le texte est requis pour les incidents de type TEXT",
      });
    }

    // Vérifier que la source est valide
    if (!Object.values(Source).includes(source as Source)) {
      return res.status(400).json({
        message:
          "Source invalide. Valeurs acceptées: WHATSAPP, FACEBOOK, X, LOCAL, TELEGRAM",
      });
    }

    // Vérifier que le type est valide
    if (!Object.values(MediaType).includes(type as MediaType)) {
      return res.status(400).json({
        message: "Type invalide. Valeurs acceptées: TEXT, IMAGE, VIDEO, AUDIO",
      });
    }

    // Persister l'incident (PENDING)
    const incident = await IncidentModel.create({
      userId,
      source: source as Source,
      type: type as MediaType,
      content: type === "TEXT" ? text : undefined,
      mediaUrl: metadata?.mediaUrl,
      severity: metadata?.severity,
      tags: metadata?.tags || [],
      detectedModels: metadata?.detectedModels || [],
    });

    // Ajouter le job à la file d'attente pour analyse (uniquement pour le texte)
    if (type === "TEXT" && text) {
      await enqueueTextAnalysis({
        incidentId: incident.id,
        text,
        userId,
        metadata,
      });
    }

    log.info(`Nouvel incident créé: ${incident.id} de source ${source}`);

    return res.status(202).json({
      incidentId: incident.id,
      status: "PENDING",
      message: "Analyse en cours",
      incident: {
        id: incident.id,
        source: incident.source,
        type: incident.type,
        status: incident.status,
        createdAt: incident.createdAt,
      },
    });
  } catch (error: unknown) {
    console.error("Erreur lors de la création du report:", error);
    return res.status(500).json({
      message: "Erreur serveur lors de la création du report d'incident.",
    });
  }
};

/**
 * Récupérer les incidents d'un utilisateur avec pagination et filtres
 * GET /api/incidents/user/:userId?page=1&limit=10&source=WHATSAPP&type=TEXT&status=PENDING
 */
export const getUserIncidents = async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const {
      page = 1,
      limit = 10,
      source,
      type,
      status,
      startDate,
      endDate,
    } = req.query;

    if (!userId) {
      return res.status(400).json({ message: "userId requis" });
    }

    const result = await IncidentModel.findMany({
      userId,
      source: source as Source,
      type: type as MediaType,
      status: status as IncidentStatus,
      page: Number(page),
      limit: Number(limit),
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined,
    });

    res.json({
      success: true,
      data: result.incidents,
      pagination: result.pagination,
      message: `${result.incidents.length} incidents trouvés`,
    });
  } catch (error) {
    console.error("Erreur lors de la récupération des incidents:", error);
    res.status(500).json({
      message: "Erreur serveur lors de la récupération des incidents.",
    });
  }
};

/**
 * Récupérer un incident spécifique par ID
 * GET /api/incidents/:id
 */
export const getIncident = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ message: "ID d'incident requis" });
    }

    const incident = await IncidentModel.findById(id);

    if (!incident) {
      return res.status(404).json({ message: "Incident non trouvé" });
    }

    res.json({
      success: true,
      data: incident,
      message: "Incident récupéré avec succès",
    });
  } catch (error) {
    console.error("Erreur lors de la récupération de l'incident:", error);
    res.status(500).json({
      message: "Erreur serveur lors de la récupération de l'incident.",
    });
  }
};

/**
 * Mettre à jour le statut d'un incident
 * PUT /api/incidents/:id/status
 */
export const updateIncidentStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, severity, tags } = req.body;

    if (!id) {
      return res.status(400).json({ message: "ID d'incident requis" });
    }

    if (
      !status ||
      !["PENDING", "REVIEWED", "IGNORED", "REPORTED"].includes(status)
    ) {
      return res.status(400).json({
        message:
          "Statut invalide. Valeurs acceptées: PENDING, REVIEWED, IGNORED, REPORTED",
      });
    }

    const updateData: {
      status: IncidentStatus;
      severity?: number;
      tags?: string[];
    } = { status };
    if (severity !== undefined) updateData.severity = severity;
    if (tags) updateData.tags = tags;

    const incident = await IncidentModel.update(id, updateData);

    if (!incident) {
      return res.status(404).json({ message: "Incident non trouvé" });
    }

    log.info(`Statut de l'incident ${id} mis à jour: ${status}`);

    res.json({
      success: true,
      data: incident,
      message: "Statut mis à jour avec succès",
    });
  } catch (error) {
    console.error("Erreur lors de la mise à jour du statut:", error);
    res.status(500).json({
      message: "Erreur serveur lors de la mise à jour du statut.",
    });
  }
};

/**
 * Supprimer un incident (admin seulement)
 * DELETE /api/incidents/:id
 */
export const deleteIncident = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ message: "ID d'incident requis" });
    }

    const incident = await IncidentModel.findById(id);

    if (!incident) {
      return res.status(404).json({ message: "Incident non trouvé" });
    }

    await IncidentModel.delete(id);

    log.info(`Incident supprimé: ${id}`);

    res.json({
      success: true,
      message: "Incident supprimé avec succès",
    });
  } catch (error) {
    console.error("Erreur lors de la suppression de l'incident:", error);
    res.status(500).json({
      message: "Erreur serveur lors de la suppression de l'incident.",
    });
  }
};

/**
 * Statistiques des incidents
 * GET /api/incidents/stats?userId=<id>
 */
export const getIncidentStats = async (req: Request, res: Response) => {
  try {
    const { userId } = req.query;

    const stats = await IncidentModel.getStats(userId as string);

    res.json({
      success: true,
      data: stats,
      message: "Statistiques récupérées avec succès",
    });
  } catch (error) {
    console.error("Erreur lors de la récupération des statistiques:", error);
    res.status(500).json({
      message: "Erreur serveur lors de la récupération des statistiques.",
    });
  }
};

/**
 * Rechercher des incidents avec filtres avancés
 * POST /api/incidents/search
 */
export const searchIncidents = async (req: Request, res: Response) => {
  try {
    const {
      userId,
      sources,
      types,
      statuses,
      startDate,
      endDate,
      severityMin,
      severityMax,
      page = 1,
      limit = 10,
    } = req.body;

    const query: {
      userId?: string;
      source?: { in: Source[] };
      type?: { in: MediaType[] };
      status?: { in: IncidentStatus[] };
      createdAt?: {
        gte?: Date;
        lte?: Date;
      };
      severity?: {
        gte?: number;
        lte?: number;
      };
    } = {};

    if (userId) query.userId = userId;
    if (sources && sources.length > 0) query.source = { in: sources };
    if (types && types.length > 0) query.type = { in: types };
    if (statuses && statuses.length > 0) query.status = { in: statuses };

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.gte = new Date(startDate);
      if (endDate) query.createdAt.lte = new Date(endDate);
    }

    if (severityMin !== undefined || severityMax !== undefined) {
      query.severity = {};
      if (severityMin !== undefined) query.severity.gte = severityMin;
      if (severityMax !== undefined) query.severity.lte = severityMax;
    }

    const result = await IncidentModel.findMany({
      userId,
      source: sources,
      type: types,
      status: statuses,
      page: Number(page),
      limit: Number(limit),
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      severityMin,
      severityMax,
    });

    res.json({
      success: true,
      data: result.incidents,
      pagination: result.pagination,
      message: `${result.incidents.length} incidents trouvés`,
    });
  } catch (error) {
    console.error("Erreur lors de la recherche d'incidents:", error);
    res.status(500).json({
      message: "Erreur serveur lors de la recherche d'incidents.",
    });
  }
};
