import { NextFunction, Request, Response } from "express";
import jwt, { TokenExpiredError } from "jsonwebtoken";
import prisma from "../prisma";
import { detectLang, msg } from "../utils/i18n";

interface AuthJwtPayload {
  sub?: number;
  userId?: number;
  email?: string;
  role?: string;
  username?: string;
}

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const lang = detectLang(req.headers["accept-language"]);
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: msg("auth.tokenRequired", lang) });
  }

  try {
    const decodedRaw = jwt.verify(token, process.env.JWT_SECRET!);

    if (typeof decodedRaw === "string") {
      return res.status(401).json({ message: msg("auth.invalidToken", lang) });
    }

    const decoded = decodedRaw as AuthJwtPayload;

    const userId = decoded.sub ?? decoded.userId;
    if (!userId) {
      return res.status(401).json({ message: msg("auth.noUserId", lang) });
    }

    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true, is_active: true },
    });

    if (!user || !user.is_active) {
      return res.status(401).json({ message: msg("auth.userInactive", lang) });
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role || "user",
    };

    return next();
  } catch (error) {
    if (error instanceof TokenExpiredError) {
      return res.status(401).json({ message: msg("auth.tokenExpired", lang) });
    }
    console.error("Auth middleware error:", error);
    return res.status(401).json({ message: msg("auth.invalidToken", lang) });
  }
};

export const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
  const lang = detectLang(req.headers["accept-language"]);
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ message: msg("auth.adminRequired", lang) });
  }
  next();
};


/** Opcionalna autentikacija: bez tokena prolazi kao gost, sa tokenom se validira. */
export const authenticateOptional = (req: Request, res: Response, next: NextFunction) => {
  if (!req.headers["authorization"]) return next();
  return authenticate(req, res, next);
};
