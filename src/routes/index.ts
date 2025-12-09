import express from "express";
import incidents from "./incidentRoutes";
import user from "./route";
import telegram from "./telegram.routes";

const app = express();

export default function registerRoutes(app: express.Application) {
  app.use("/api/user", user);
  app.use("/api/incidents", incidents);
  app.use("/api/telegram", telegram);
}
