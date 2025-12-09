import cookieParser from "cookie-parser";
import { NextFunction, Request, Response } from "express";

// Middleware pour parser les cookies
export const cookieMiddleware = cookieParser();

// Middleware pour vérifier la session
export const requireSession = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const sessionId = req.cookies?.sessionId;

  if (!sessionId) {
    return res.status(401).json({ message: "Aucune session active." });
  }

  next();
};
