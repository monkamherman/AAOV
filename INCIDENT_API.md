# API de Gestion des Incidents

Cette documentation décrit l'API pour la gestion des reports d'incidents, particulièrement conçue pour le bot Telegram et autres sources.

## Base URL

```
/api/incidents
```

## Endpoints

### 1. Créer un report d'incident

**POST** `/api/incidents/reports`

Crée un nouvel incident et l'ajoute à la file d'attente pour analyse.

**Corps de la requête :**

```json
{
  "userId": "string",
  "source": "WHATSAPP" | "FACEBOOK" | "X" | "LOCAL",
  "type": "TEXT" | "IMAGE" | "VIDEO" | "AUDIO",
  "text": "string (optionnel, requis si type=TEXT)",
  "metadata": {
    "mediaUrl": "string (optionnel)",
    "severity": "number (optionnel)",
    "tags": ["string"] (optionnel),
    "detectedModels": [{"model": "string", "score": "number"}] (optionnel)
  }
}
```

**Réponse :**

```json
{
  "incidentId": "string",
  "status": "PENDING",
  "message": "Analyse en cours",
  "incident": {
    "id": "string",
    "source": "WHATSAPP",
    "type": "TEXT",
    "status": "PENDING",
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### 2. Récupérer les incidents d'un utilisateur

**GET** `/api/incidents/user/:userId`

Récupère tous les incidents pour un utilisateur spécifique avec pagination.

**Paramètres de requête :**

- `page`: numéro de page (défaut: 1)
- `limit`: nombre d'incidents par page (défaut: 10)
- `source`: filtre par source (WHATSAPP, FACEBOOK, X, LOCAL)
- `type`: filtre par type (TEXT, IMAGE, VIDEO, AUDIO)
- `status`: filtre par statut (PENDING, REVIEWED, IGNORED, REPORTED)
- `startDate`: date de début (ISO string)
- `endDate`: date de fin (ISO string)

**Réponse :**

```json
{
  "success": true,
  "data": [
    {
      "id": "string",
      "userId": "string",
      "source": "WHATSAPP",
      "type": "TEXT",
      "content": "string",
      "status": "PENDING",
      "severity": 75,
      "tags": ["threat", "urgent"],
      "createdAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 25,
    "pages": 3
  },
  "message": "2 incidents trouvés"
}
```

### 3. Récupérer un incident spécifique

**GET** `/api/incidents/:id`

Récupère les détails complets d'un incident spécifique.

**Réponse :**

```json
{
  "success": true,
  "data": {
    "id": "string",
    "userId": "string",
    "source": "WHATSAPP",
    "type": "TEXT",
    "content": "string",
    "mediaUrl": "string",
    "status": "PENDING",
    "severity": 75,
    "tags": ["threat", "urgent"],
    "detectedModels": [{ "model": "threat_detection", "score": 0.85 }],
    "user": {
      "id": "string",
      "sessionId": "string",
      "pseudo": "string"
    },
    "createdAt": "2024-01-01T00:00:00.000Z"
  },
  "message": "Incident récupéré avec succès"
}
```

### 4. Mettre à jour le statut d'un incident

**PUT** `/api/incidents/:id/status`

Met à jour le statut d'un incident (et optionnellement la sévérité et les tags).

**Corps de la requête :**

```json
{
  "status": "PENDING" | "REVIEWED" | "IGNORED" | "REPORTED",
  "severity": "number (optionnel)",
  "tags": ["string"] (optionnel)
}
```

**Réponse :**

```json
{
  "success": true,
  "data": {
    "id": "string",
    "status": "REVIEWED",
    "severity": 80,
    "tags": ["threat", "urgent", "reviewed"]
  },
  "message": "Statut mis à jour avec succès"
}
```

### 5. Supprimer un incident

**DELETE** `/api/incidents/:id`

Supprime un incident (réservé aux administrateurs).

**Réponse :**

```json
{
  "success": true,
  "message": "Incident supprimé avec succès"
}
```

### 6. Statistiques des incidents

**GET** `/api/incidents/stats`

Récupère les statistiques des incidents globales ou par utilisateur.

**Paramètres de requête :**

- `userId`: optionnel, filtrer par utilisateur

**Réponse :**

```json
{
  "success": true,
  "data": {
    "total": 150,
    "byStatus": [
      { "status": "PENDING", "_count": 45 },
      { "status": "REVIEWED", "_count": 80 },
      { "status": "IGNORED", "_count": 15 },
      { "status": "REPORTED", "_count": 10 }
    ],
    "bySource": [
      { "source": "WHATSAPP", "_count": 80 },
      { "source": "FACEBOOK", "_count": 35 },
      { "source": "X", "_count": 25 },
      { "source": "LOCAL", "_count": 10 }
    ],
    "byType": [
      { "type": "TEXT", "_count": 90 },
      { "type": "IMAGE", "_count": 35 },
      { "type": "VIDEO", "_count": 20 },
      { "type": "AUDIO", "_count": 5 }
    ],
    "recentCount": 12
  },
  "message": "Statistiques récupérées avec succès"
}
```

### 7. Rechercher des incidents

**POST** `/api/incidents/search`

Recherche avancée d'incidents avec filtres multiples.

**Corps de la requête :**

```json
{
  "userId": "string (optionnel)",
  "sources": ["WHATSAPP", "FACEBOOK"] (optionnel),
  "types": ["TEXT", "IMAGE"] (optionnel),
  "statuses": ["PENDING", "REVIEWED"] (optionnel),
  "startDate": "2024-01-01T00:00:00.000Z" (optionnel),
  "endDate": "2024-12-31T23:59:59.999Z" (optionnel),
  "severityMin": 50 (optionnel),
  "severityMax": 100 (optionnel),
  "page": 1,
  "limit": 10
}
```

## Flow de travail

1. **Création** : Un incident est créé via `POST /reports` avec statut `PENDING`
2. **Analyse** : Si c'est du texte, il est ajouté à la file d'attente pour analyse automatique
3. **Traitement** : Le système analyse le contenu et met à jour sévérité, tags et statut
4. **Consultation** : Les incidents peuvent être consultés, filtrés et mis à jour
5. **Suivi** : Les statistiques permettent de suivre les tendances

## Codes d'erreur

- `400` : Requête invalide (champs manquants, valeurs invalides)
- `404` : Incident non trouvé
- `500` : Erreur serveur interne

## Notes importantes

- Tous les timestamps sont en format ISO 8601
- Les IDs sont des chaînes de caractères MongoDB
- La file d'attente traite uniquement les incidents de type TEXT
- Les médias (IMAGE, VIDEO, AUDIO) sont stockés via `mediaUrl` mais ne sont pas analysés automatiquement pour le moment
