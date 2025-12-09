import { Queue } from "bullmq";
import IORedis from "ioredis";

// Configuration Redis
const connection = new IORedis(
  process.env.REDIS_URL || "redis://localhost:6379",
  {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  }
);
export const analysisQueue = new Queue("analysis", {
  connection,
  prefix: process.env.BULL_PREFIX || "bull",
});

export interface TextAnalysisPayload {
  incidentId: string;
  text: string;
  userId: string;
  metadata?: {
    lang?: string;
    mediaUrl?: string;
    [key: string]: unknown;
  };
}

export const enqueueTextAnalysis = async (payload: TextAnalysisPayload) => {
  return analysisQueue.add("text-analysis", payload, {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    removeOnComplete: true,
    removeOnFail: false,
    priority: 10, // Priorité moyenne
  });
};

export const enqueueImageAnalysis = async (payload: {
  incidentId: string;
  imageUrl: string;
  userId: string;
  metadata?: Record<string, unknown>;
}) => {
  return analysisQueue.add("image-analysis", payload, {
    attempts: 3,
    backoff: { type: "exponential", delay: 3000 },
    removeOnComplete: true,
    removeOnFail: false,
    priority: 8,
  });
};

export const enqueueAudioAnalysis = async (payload: {
  incidentId: string;
  audioUrl: string;
  userId: string;
  metadata?: Record<string, unknown>;
}) => {
  return analysisQueue.add("audio-analysis", payload, {
    attempts: 3,
    backoff: { type: "exponential", delay: 4000 },
    removeOnComplete: true,
    removeOnFail: false,
    priority: 6,
  });
};

// Obtenir les statistiques de la queue
export const getQueueStats = async () => {
  const [waiting, active, completed, failed] = await Promise.all([
    analysisQueue.getWaiting(),
    analysisQueue.getActive(),
    analysisQueue.getCompleted(),
    analysisQueue.getFailed(),
  ]);

  return {
    waiting: waiting.length,
    active: active.length,
    completed: completed.length,
    failed: failed.length,
  };
};

// Vider la queue (pour maintenance)
export const clearQueue = async () => {
  await analysisQueue.drain();
};

// Mettre en pause la queue
export const pauseQueue = async () => {
  await analysisQueue.pause();
};

// Reprendre la queue
export const resumeQueue = async () => {
  await analysisQueue.resume();
};
