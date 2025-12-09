import { Router } from "express";
import {
  completeOnboardingAnonymous,
  createOrGetSession,
  deleteUser,
  destroySession,
  getCurrentUser,
  getUsers,
  updateAnonymousUser,
} from "../controllers";
import { cookieMiddleware, requireSession } from "../middleware/session";

const router = Router();

// Appliquer le middleware pour parser les cookies sur toutes les routes
router.use(cookieMiddleware);

/**
 * @route GET /api/users/session
 * @desc Créer ou récupérer une session utilisateur anonyme
 * @access Public
 */
router.get("/session", createOrGetSession);

/**
 * @route GET /api/users/me
 * @desc Récupérer les informations de l'utilisateur courant
 * @access Private (nécessite une session active)
 */
router.get("/me", requireSession, getCurrentUser);

/**
 * @route PUT /api/users/me
 * @desc Mettre à jour les informations de l'utilisateur anonyme
 * @access Private (nécessite une session active)
 * @body {
 *   pseudo?: string,
 *   age?: number,
 *   gender?: "MALE" | "FEMALE" | "OTHER" | "PREFER_NOT_TO_SAY",
 *   location?: string,
 *   languages?: string[],
 *   threatModel?: "DEFAULT" | "ACTIVIST" | "TEEN_GIRL" | "PUBLIC_FIGURE",
 *   consent?: {
 *     scanText: boolean,
 *     scanImages: boolean,
 *     scanAudio: boolean,
 *     shareAnonymousData: boolean
 *   },
 *   connectedApps?: {
 *     whatsapp: boolean,
 *     facebook: boolean,
 *     x: boolean
 *   }
 * }
 */
router.put("/me", requireSession, updateAnonymousUser);

/**
 * @route POST /api/users/onboarding
 * @desc Compléter l'onboarding de l'utilisateur
 * @access Private (nécessite une session active)
 * @body {
 *   threatModel?: "DEFAULT" | "ACTIVIST" | "TEEN_GIRL" | "PUBLIC_FIGURE",
 *   consent: {
 *     scanText: boolean,
 *     scanImages: boolean,
 *     scanAudio: boolean,
 *     shareAnonymousData: boolean
 *   }
 * }
 */
router.post("/onboarding", requireSession, completeOnboardingAnonymous);

/**
 * @route DELETE /api/users/session
 * @desc Détruire la session (logout)
 * @access Private (nécessite une session active)
 */
router.delete("/session", requireSession, destroySession);

// ===== Routes Admin =====

/**
 * @route GET /api/users
 * @desc Lister tous les utilisateurs anonymes (avec pagination)
 * @access Admin
 * @query { page?: number, limit?: number, search?: string }
 */
router.get("/", getUsers);

/**
 * @route DELETE /api/users/:sessionId
 * @desc Supprimer un utilisateur par sessionId
 * @access Admin
 */
router.delete("/:sessionId", deleteUser);

export default router;
