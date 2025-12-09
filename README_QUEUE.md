# Service de Queue d'Analyse

Ce document décrit l'architecture et l'utilisation du service de queue pour l'analyse des incidents.

## Architecture

### Composants

1. **Queue Service** (`src/services/queue.service.ts`)
   - Gestion des files d'attente avec BullMQ
   - Support pour les analyses de texte, image et audio
   - Configuration Redis pour la persistance

2. **Analysis Worker** (`src/workers/analysis.worker.ts`)
   - Workers autonomes pour traiter les jobs
   - Intégration avec le service Detoxify
   - Gestion des erreurs et retries

3. **Detoxify Service** (`detoxify-service/`)
   - Service Python FastAPI pour l'analyse de texte
   - Modèle de détection de toxicité
   - API REST pour l'analyse

## Installation

### Dépendances Backend

```bash
bun add bullmq ioredis axios
```

### Service Detoxify

```bash
cd detoxify-service
pip install -r requirements.txt
```

## Configuration

### Variables d'environnement

```env
# Redis
REDIS_URL=redis://localhost:6379
BULL_PREFIX=aaov

# Service Detoxify
DETOXIFY_URL=http://localhost:8000
DETOXIFY_API_KEY=your-secret-api-key
```

## Démarrage

### 1. Démarrer Redis

```bash
docker run -d -p 6379:6379 redis:latest
```

### 2. Démarrer le service Detoxify

```bash
cd detoxify-service
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 3. Démarrer le worker d'analyse

```bash
bun run worker
```

### 4. Démarrer l'application principale

```bash
bun run dev
```

## Utilisation

### Créer un report d'incident

```typescript
// Le controller ajoute automatiquement le job à la queue
const response = await fetch("/api/incidents/reports", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    userId: "user123",
    source: "TELEGRAM",
    type: "TEXT",
    text: "Ce message contient du contenu toxique",
    metadata: { lang: "fr" },
  }),
});
```

### Workflow

1. **Création** : L'incident est créé avec le statut `PENDING`
2. **Queue** : Le job est ajouté à la file d'attente `analysis`
3. **Worker** : Le worker traite le job et appelle Detoxify
4. **Analyse** : Detoxify retourne les scores de toxicité
5. **Mise à jour** : L'incident est mis à jour avec les résultats
6. **Preuve** : Si toxicité ≥ 0.9, une preuve est créée

## Types d'analyse

### Text Analysis

- Priorité: 10
- Tentatives: 3 avec backoff exponentiel
- Timeout: 20s
- Concurrence: 5 jobs

### Image Analysis (placeholder)

- Priorité: 8
- Tentatives: 3 avec backoff exponentiel
- Timeout: 30s
- Concurrence: 2 jobs

### Audio Analysis (placeholder)

- Priorité: 6
- Tentatives: 3 avec backoff exponentiel
- Timeout: 50s
- Concurrence: 1 job

## Monitoring

### Statistiques de la Queue

```typescript
import { getQueueStats } from "./services/queue.service";

const stats = await getQueueStats();
console.log(stats);
// { waiting: 5, active: 2, completed: 150, failed: 3 }
```

### Logs

Les workers loggent toutes les opérations:

- Début/fin de traitement
- Erreurs avec stack trace
- Mises à jour d'incidents

## API Detoxify

### Endpoints

- `POST /analyze/text` - Analyser un texte
- `POST /analyze/batch` - Analyser plusieurs textes
- `GET /health` - Vérifier la santé du service
- `GET /model/info` - Informations sur le modèle

### Response Format

```json
{
  "traceId": "incident123",
  "labels": {
    "toxicity": 0.85,
    "severe_toxicity": 0.3,
    "obscene": 0.2,
    "threat": 0.1,
    "insult": 0.6,
    "identity_hate": 0.05
  },
  "predicted_label": "toxicity",
  "confidence": 0.85,
  "model_details": {
    "name": "detoxify-original",
    "type": "toxicity-classification"
  },
  "version": "detoxify-v1"
}
```

## Sécurité

- Clé API requise pour Detoxify
- Validation des entrées
- Timeout sur les appels externes
- Retry limité pour éviter les boucles infinies

## Performance

- Workers concurrents pour optimiser le débit
- File d'attente persistante avec Redis
- Priorisation des jobs
- Nettoyage automatique des jobs complétés

## Déploiement

### Docker Compose

```yaml
version: "3.8"
services:
  redis:
    image: redis:latest
    ports:
      - "6379:6379"

  detoxify:
    build: ./detoxify-service
    ports:
      - "8000:8000"
    environment:
      - API_KEY=your-secret-api-key

  app:
    build: .
    ports:
      - "3000:3000"
    depends_on:
      - redis
      - detoxify
    environment:
      - REDIS_URL=redis://redis:6379
      - DETOXIFY_URL=http://detoxify:8000
      - DETOXIFY_API_KEY=your-secret-api-key

  worker:
    build: .
    command: ["bun", "run", "worker"]
    depends_on:
      - redis
      - detoxify
    environment:
      - REDIS_URL=redis://redis:6379
      - DETOXIFY_URL=http://detoxify:8000
      - DETOXIFY_API_KEY=your-secret-api-key
```

## Maintenance

### Commandes utiles

```bash
# Vider la queue
import { clearQueue } from './services/queue.service';
await clearQueue();

# Mettre en pause la queue
await pauseQueue();

# Reprendre la queue
await resumeQueue();
```

### Monitoring Redis

```bash
# Connecter à Redis CLI
redis-cli

# Vérifier les queues
KEYS bull:analysis:*

# Voir les jobs en attente
LRANGE bull:analysis:waiting 0 10
```
