import { Router } from "express";
import {
  createReport,
  deleteIncident,
  getIncident,
  getIncidentStats,
  getUserIncidents,
  searchIncidents,
  updateIncidentStatus,
} from "../controllers/incident.controller";

const router = Router();

// POST /api/incidents/reports - Créer un nouveau report d'incident
router.post("/reports", createReport);

// POST /api/incidents/search - Rechercher des incidents avec filtres avancés
router.post("/search", searchIncidents);

// GET /api/incidents/user/:userId - Récupérer les incidents d'un utilisateur
router.get("/user/:userId", getUserIncidents);

// GET /api/incidents/stats - Statistiques des incidents
router.get("/stats", getIncidentStats);

// GET /api/incidents/:id - Récupérer un incident spécifique
router.get("/:id", getIncident);

// PUT /api/incidents/:id/status - Mettre à jour le statut d'un incident
router.put("/:id/status", updateIncidentStatus);

// DELETE /api/incidents/:id - Supprimer un incident (admin)
router.delete("/:id", deleteIncident);

export default router;
