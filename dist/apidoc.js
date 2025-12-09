"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupApiDoc = void 0;
const env_1 = require("./core/config/env");
const setupApiDoc = (app) => {
    // Route pour servir la documentation apiDoc générée
    app.get("/api-docs", (req, res) => {
        res.json({
            title: "AAOV API Documentation",
            version: "1.0.0",
            description: "Système de gestion d'utilisateurs anonymes avec sessions sécurisées",
            baseUrl: `http://localhost:${env_1.envs.PORT}`,
            endpoints: {
                "Session Management": {
                    "GET /api/users/session": "Créer ou récupérer une session utilisateur anonyme",
                    "DELETE /api/users/session": "Détruire la session (logout)",
                },
                "User Profile": {
                    "GET /api/users/me": "Récupérer l'utilisateur courant",
                    "PUT /api/users/me": "Mettre à jour le profil",
                    "POST /api/users/onboarding": "Compléter l'onboarding",
                },
                Admin: {
                    "GET /api/users": "Lister les utilisateurs (pagination + recherche)",
                    "DELETE /api/users/:sessionId": "Supprimer un utilisateur",
                },
            },
        });
    });
};
exports.setupApiDoc = setupApiDoc;
//# sourceMappingURL=apidoc.js.map