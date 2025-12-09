import log from "../utils/logger";
import {
  audioAnalysisWorker,
  imageAnalysisWorker,
  textAnalysisWorker,
} from "./analysis.worker";

log.info("Démarrage des workers d'analyse...");

// Les workers démarrent automatiquement lors de l'importation
// Ce fichier sert principalement à démarrer les workers dans un processus séparé

export { audioAnalysisWorker, imageAnalysisWorker, textAnalysisWorker };
