# AAOV - Système de Gestion d'Utilisateurs Anonymes

## 📋 Description

AAOV (Anti-Online Violence) est un système de gestion d'utilisateurs anonymes avec sessions sécurisées, conçu pour protéger les utilisateurs contre le harcèlement en ligne tout en préservant leur anonymat.

## 🚀 Fonctionnalités

### 🎯 Gestion d'Utilisateurs Anonymes

- **Sessions uniques** : Génération automatique d'ID de session avec UUID
- **Cookies sécurisés** : Stockage côté client avec `httpOnly`, `secure`, et `sameSite`
- **Profils anonymes** : Pseudo, âge, genre, localisation
- **Multi-langues** : Support des langues (français, anglais, pidgin, fulfulde)

### 🔐 Sécurité

- **Session-based auth** : Pas de mots de passe, uniquement des sessions
- **Cookies sécurisés** : Protection contre XSS et CSRF
- **Consentement granulaire** : Contrôle des permissions de scan
- **Threat models** : Adaptation selon le profil utilisateur

### 🛠️ Architecture Technique

#### Base de Données

- **MongoDB** : Stockage des sessions et profils utilisateurs
- **Prisma ORM** : Mapping type-safe entre schéma et base de données
- **ObjectId** : Identifiants uniques pour chaque session

#### Backend

- **Node.js + TypeScript** : Serveur robuste avec typage strict
- **Express.js** : Framework HTTP avec middleware
- **Cookie Parser** : Gestion des cookies de session

#### Schéma Utilisateur

```typescript
{
  sessionId: string,        // UUID unique
  pseudo?: string,          // Nom d'affichage
  age?: number,            // Âge de l'utilisateur
  gender?: Gender,          // MALE | FEMALE | OTHER | PREFER_NOT_TO_SAY
  location?: string,        // Ville/pays
  languages: string[],      // Langues parlées
  threatModel: ThreatModel, // DEFAULT | ACTIVIST | TEEN_GIRL | PUBLIC_FIGURE
  consent?: Consent,       // Permissions de scan
  connectedApps?: ConnectedApps, // WhatsApp, Facebook, X
  onboardingCompleted: boolean,
  createdAt: DateTime,
  updatedAt: DateTime
}
```

## 📡 API Endpoints

### Session Management

- `GET /api/users/session` - Créer ou récupérer une session
- `DELETE /api/users/session` - Détruire la session (logout)

### User Profile

- `GET /api/users/me` - Récupérer l'utilisateur courant
- `PUT /api/users/me` - Mettre à jour le profil
- `POST /api/users/onboarding` - Compléter l'onboarding

### Admin (sécurisé)

- `GET /api/users` - Lister les utilisateurs (pagination + recherche)
- `DELETE /api/users/:sessionId` - Supprimer un utilisateur

## 🚀 Déploiement

### Local Development

```bash
# Installation des dépendances
bun install

# Génération du client Prisma
bunx prisma generate

# Synchronisation du schéma
bunx prisma db push

# Démarrage du serveur
bun run dev
```

### Production (Render)

Le projet est configuré pour le déploiement automatique sur Render via `render.yaml` :

```yaml
services:
  - type: web
    name: ooav
    env: node
    plan: free
    buildCommand: bun install && bunx prisma generate
    startCommand: bunx ts-node src/app.ts
    healthCheckPath: /health
```

## 🔧 Configuration

### Variables d'Environnement

```bash
PORT=10000
NODE_ENV=production
DATABASE_URL=mongodb+srv://...
ALLOWED_ORIGINS=https://ooav.onrender.com
JWT_SECRET=...
JWT_EXPIRES_IN=1d
```

### Dépendances Principales

- **@prisma/client** : ORM MongoDB
- **express** : Framework web
- **uuid** : Génération d'identifiants uniques
- **cookie-parser** : Gestion des cookies
- **typescript** : Typage strict

## 🎯 Cas d'Usage

### 1. Utilisateur Anonyme

1. Visite l'application
2. Session automatiquement créée via `GET /api/users/session`
3. Cookie de session stocké côté client
4. Profil progressivement renseigné

### 2. Onboarding Personnalisé

1. Renseignement du profil (pseudo, âge, genre, localisation)
2. Sélection du modèle de menace adapté
3. Configuration des consentements de scan
4. Validation finale via `POST /api/users/onboarding`

### 3. Protection Continue

- Session persistente (1 an par défaut)
- Mise à jour du profil possible
- Logout contrôlé via `DELETE /api/users/session`

## 🔒 Sécurité Implémentée

### Protection des Données

- **Anonymat total** : Pas de données personnelles identificatrices
- **Sessions uniques** : UUID v4 pour chaque utilisateur
- **Cookies sécurisés** : `httpOnly`, `secure`, `sameSite=strict`

### Contrôle d'Accès

- **Middleware de session** : Vérification automatique
- **Validation des entrées** : Types TypeScript stricts
- **Gestion des erreurs** : Réponses HTTP appropriées

## 📊 Monitoring & Logging

### Logs Structurés

- Création de sessions
- Mises à jour de profils
- Erreurs d'authentification
- Tentatives d'accès non autorisées

### Métriques

- Nombre d'utilisateurs actifs
- Taux d'onboarding complété
- Distribution des modèles de menace

## 🔄 Cycle de Vie

```mermaid
graph TD
    A[Visiteur] --> B[Création Session]
    B --> C[Cookie Stocké]
    C --> D[Profil Anonyme]
    D --> E[Onboarding]
    E --> F[Utilisateur Actif]
    F --> G[Mises à jour]
    G --> H[Logout/Expiration]
    H --> A
```

## 🤝 Contributing

### Standards de Code

- **TypeScript strict** : Typage complet et vérification
- **ESLint + Prettier** : Code propre et formaté
- **Comments français** : Documentation en français
- **Architecture REST** : Endpoints clairs et prédictibles

### Développement Local

1. Fork du projet
2. Installation : `bun install`
3. Branch feature : `git checkout -b feature/nom`
4. Développement avec tests
5. Push + Pull Request

## 📝 Licence

Ce projet est développé dans le cadre de la lutte contre le harcèlement en ligne et la protection des utilisateurs vulnérables.

---

**AAOV** - Protéger les anonymes, préserver les identités, lutter contre la violence en ligne.
