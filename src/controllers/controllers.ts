import { PrismaClient } from "@prisma/client";
import { Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { HttpCode } from "../core/constants";
import log from "../utils/logger";

const prisma = new PrismaClient();

// Générer un ID de session unique
function generateSessionId(): string {
  return uuidv4();
}

// Créer ou récupérer une session utilisateur anonyme
export async function createOrGetSession(req: Request, res: Response) {
  try {
    // Vérifier si un sessionId existe déjà dans les cookies
    let sessionId = req.cookies?.sessionId;

    if (sessionId) {
      // Vérifier si la session existe en base de données
      const existingUser = await prisma.user.findUnique({
        where: { sessionId },
        select: {
          id: true,
          sessionId: true,
          pseudo: true,
          age: true,
          gender: true,
          location: true,
          languages: true,
          onboardingCompleted: true,
          threatModel: true,
          createdAt: true,
        },
      });

      if (existingUser) {
        return res.json(existingUser);
      }
    }

    // Créer une nouvelle session
    sessionId = generateSessionId();
    const newUser = await prisma.user.create({
      data: {
        sessionId,
        languages: [], // langue par défaut vide
      },
      select: {
        id: true,
        sessionId: true,
        pseudo: true,
        age: true,
        gender: true,
        location: true,
        languages: true,
        onboardingCompleted: true,
        threatModel: true,
        createdAt: true,
      },
    });

    // Définir le cookie de session (valide 1 an)
    res.cookie("sessionId", sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 365 * 24 * 60 * 60 * 1000, // 1 an
    });

    res.status(HttpCode.CREATED).json(newUser);
    log.info(`Nouvelle session créée: ${sessionId}`);
  } catch (error: unknown) {
    console.error(error);
    res.status(500).json({
      message: "Erreur serveur lors de la création de la session.",
    });
  }
}

// Mettre à jour les informations de l'utilisateur anonyme
export async function updateAnonymousUser(req: Request, res: Response) {
  const sessionId = req.cookies?.sessionId;

  if (!sessionId) {
    return res.status(401).json({ message: "Aucune session active." });
  }

  const {
    pseudo,
    age,
    gender,
    location,
    languages,
    threatModel,
    consent,
    connectedApps,
  } = req.body;

  try {
    const user = await prisma.user.findUnique({ where: { sessionId } });
    if (!user) {
      return res.status(404).json({ message: "Session non trouvée." });
    }

    const dataToUpdate: Partial<{
      pseudo?: string;
      age?: number;
      gender?: "MALE" | "FEMALE" | "OTHER" | "PREFER_NOT_TO_SAY";
      location?: string;
      languages?: string[];
      onboardingCompleted?: boolean;
      threatModel?: "DEFAULT" | "ACTIVIST" | "TEEN_GIRL" | "PUBLIC_FIGURE";
      consent?: {
        scanText: boolean;
        scanImages: boolean;
        scanAudio: boolean;
        shareAnonymousData: boolean;
      };
      connectedApps?: {
        whatsapp: boolean;
        facebook: boolean;
        x: boolean;
      };
    }> = {
      pseudo,
      age,
      gender,
      location,
      languages,
      threatModel,
    };

    // Mettre à jour le consentement si fourni
    if (consent) {
      dataToUpdate.consent = {
        scanText: consent.scanText,
        scanImages: consent.scanImages,
        scanAudio: consent.scanAudio,
        shareAnonymousData: consent.shareAnonymousData,
      };
    }

    // Mettre à jour les applications connectées si fournies
    if (connectedApps) {
      dataToUpdate.connectedApps = {
        whatsapp: connectedApps.whatsapp,
        facebook: connectedApps.facebook,
        x: connectedApps.x,
      };
    }

    const updatedUser = await prisma.user.update({
      where: { sessionId },
      data: dataToUpdate,
      select: {
        id: true,
        sessionId: true,
        pseudo: true,
        age: true,
        gender: true,
        location: true,
        languages: true,
        onboardingCompleted: true,
        threatModel: true,
        consent: true,
        connectedApps: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    res.json(updatedUser);
    log.info(`Utilisateur anonyme mis à jour: ${sessionId}`);
  } catch (error: unknown) {
    console.error(error);
    res.status(500).json({
      message: "Erreur serveur lors de la mise à jour de l'utilisateur.",
    });
  }
}

// Récupérer l'utilisateur courant par sessionId
export async function getCurrentUser(req: Request, res: Response) {
  const sessionId = req.cookies?.sessionId;

  if (!sessionId) {
    return res.status(401).json({ message: "Aucune session active." });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { sessionId },
      select: {
        id: true,
        sessionId: true,
        pseudo: true,
        age: true,
        gender: true,
        location: true,
        languages: true,
        onboardingCompleted: true,
        threatModel: true,
        consent: true,
        connectedApps: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({ message: "Session non trouvée." });
    }

    res.json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Erreur serveur lors de la récupération de l'utilisateur.",
    });
  }
}

// Supprimer un utilisateur par sessionId - pour admin
export async function deleteUser(req: Request, res: Response) {
  const { sessionId } = req.params;

  try {
    const user = await prisma.user.findUnique({ where: { sessionId } });
    if (!user) {
      return res.status(404).json({ message: "Utilisateur non trouvé." });
    }

    await prisma.user.delete({ where: { sessionId } });

    res.json({ message: "Utilisateur supprimé avec succès." });
    log.info(`Utilisateur supprimé: ${sessionId}`);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Erreur serveur lors de la suppression de l'utilisateur.",
    });
  }
}

// Lister tous les utilisateurs anonymes (avec pagination) - pour admin
export async function getUsers(req: Request, res: Response) {
  const { page = 1, limit = 10, search } = req.query;

  try {
    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const where = search
      ? {
          OR: [
            { pseudo: { contains: search as string } },
            { location: { contains: search as string } },
          ],
        }
      : {};

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take,
        select: {
          id: true,
          sessionId: true,
          pseudo: true,
          age: true,
          gender: true,
          location: true,
          languages: true,
          onboardingCompleted: true,
          threatModel: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.user.count({ where }),
    ]);

    res.json({
      users,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Erreur serveur lors de la récupération des utilisateurs.",
    });
  }
}

// Compléter l'onboarding pour utilisateur anonyme
export async function completeOnboardingAnonymous(req: Request, res: Response) {
  const sessionId = req.cookies?.sessionId;

  if (!sessionId) {
    return res.status(401).json({ message: "Aucune session active." });
  }

  const { threatModel, consent } = req.body;

  try {
    const user = await prisma.user.findUnique({ where: { sessionId } });
    if (!user) {
      return res.status(404).json({ message: "Session non trouvée." });
    }

    const updatedUser = await prisma.user.update({
      where: { sessionId },
      data: {
        onboardingCompleted: true,
        threatModel: threatModel || "DEFAULT",
        consent: consent
          ? {
              scanText: consent.scanText || false,
              scanImages: consent.scanImages || false,
              scanAudio: consent.scanAudio || false,
              shareAnonymousData: consent.shareAnonymousData || false,
            }
          : undefined,
      },
      select: {
        id: true,
        sessionId: true,
        pseudo: true,
        age: true,
        gender: true,
        location: true,
        onboardingCompleted: true,
        threatModel: true,
        consent: true,
        updatedAt: true,
      },
    });

    res.json(updatedUser);
    log.info(`Onboarding complété pour la session: ${sessionId}`);
  } catch (error: unknown) {
    console.error(error);
    res.status(500).json({
      message: "Erreur serveur lors de la complétion de l'onboarding.",
    });
  }
}

// Détruire une session (logout)
export async function destroySession(req: Request, res: Response) {
  const sessionId = req.cookies?.sessionId;

  if (!sessionId) {
    return res.status(401).json({ message: "Aucune session active." });
  }

  try {
    // Optionnel: supprimer l'utilisateur de la base de données
    // await prisma.user.delete({ where: { sessionId } });

    // Effacer le cookie
    res.clearCookie("sessionId", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
    });

    res.json({ message: "Session détruite avec succès." });
    log.info(`Session détruite: ${sessionId}`);
  } catch (error: unknown) {
    console.error(error);
    res.status(500).json({
      message: "Erreur serveur lors de la destruction de la session.",
    });
  }
}
