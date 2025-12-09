"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireSession = exports.cookieMiddleware = void 0;
const cookie_parser_1 = __importDefault(require("cookie-parser"));
// Middleware pour parser les cookies
exports.cookieMiddleware = (0, cookie_parser_1.default)();
// Middleware pour vérifier la session
const requireSession = (req, res, next) => {
    const sessionId = req.cookies?.sessionId;
    if (!sessionId) {
        return res.status(401).json({ message: "Aucune session active." });
    }
    next();
};
exports.requireSession = requireSession;
//# sourceMappingURL=session.js.map