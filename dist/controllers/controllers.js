"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createOrGetSession = createOrGetSession;
exports.updateAnonymousUser = updateAnonymousUser;
exports.getCurrentUser = getCurrentUser;
exports.deleteUser = deleteUser;
exports.getUsers = getUsers;
exports.completeOnboardingAnonymous = completeOnboardingAnonymous;
exports.destroySession = destroySession;
const client_1 = require("@prisma/client");
const uuid_1 = require("uuid");
const constants_1 = require("../core/constants");
const logger_1 = __importDefault(require("../utils/logger"));
const prisma = new client_1.PrismaClient();
// Générer un ID de session unique
function generateSessionId() {
    return (0, uuid_1.v4)();
}
// Créer ou récupérer une session utilisateur anonyme
async function createOrGetSession(req, res) {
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
        res.status(constants_1.HttpCode.CREATED).json(newUser);
        logger_1.default.info(`Nouvelle session créée: ${sessionId}`);
    }
    catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Erreur serveur lors de la création de la session.",
        });
    }
}
// Mettre à jour les informations de l'utilisateur anonyme
async function updateAnonymousUser(req, res) {
    const sessionId = req.cookies?.sessionId;
    if (!sessionId) {
        return res.status(401).json({ message: "Aucune session active." });
    }
    const { pseudo, age, gender, location, languages, threatModel, consent, connectedApps, } = req.body;
    try {
        const user = await prisma.user.findUnique({ where: { sessionId } });
        if (!user) {
            return res.status(404).json({ message: "Session non trouvée." });
        }
        const dataToUpdate = {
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
        logger_1.default.info(`Utilisateur anonyme mis à jour: ${sessionId}`);
    }
    catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Erreur serveur lors de la mise à jour de l'utilisateur.",
        });
    }
}
// Récupérer l'utilisateur courant par sessionId
async function getCurrentUser(req, res) {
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
    }
    catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Erreur serveur lors de la récupération de l'utilisateur.",
        });
    }
}
// Supprimer un utilisateur par sessionId - pour admin
async function deleteUser(req, res) {
    const { sessionId } = req.params;
    try {
        const user = await prisma.user.findUnique({ where: { sessionId } });
        if (!user) {
            return res.status(404).json({ message: "Utilisateur non trouvé." });
        }
        await prisma.user.delete({ where: { sessionId } });
        res.json({ message: "Utilisateur supprimé avec succès." });
        logger_1.default.info(`Utilisateur supprimé: ${sessionId}`);
    }
    catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Erreur serveur lors de la suppression de l'utilisateur.",
        });
    }
}
// Lister tous les utilisateurs anonymes (avec pagination) - pour admin
async function getUsers(req, res) {
    const { page = 1, limit = 10, search } = req.query;
    try {
        const skip = (Number(page) - 1) * Number(limit);
        const take = Number(limit);
        const where = search
            ? {
                OR: [
                    { pseudo: { contains: search } },
                    { location: { contains: search } },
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
    }
    catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Erreur serveur lors de la récupération des utilisateurs.",
        });
    }
}
// Compléter l'onboarding pour utilisateur anonyme
async function completeOnboardingAnonymous(req, res) {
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
        logger_1.default.info(`Onboarding complété pour la session: ${sessionId}`);
    }
    catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Erreur serveur lors de la complétion de l'onboarding.",
        });
    }
}
// Détruire une session (logout)
async function destroySession(req, res) {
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
        logger_1.default.info(`Session détruite: ${sessionId}`);
    }
    catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Erreur serveur lors de la destruction de la session.",
        });
    }
}
//# sourceMappingURL=controllers.js.map