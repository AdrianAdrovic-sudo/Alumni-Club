import { NextFunction, Request, RequestHandler, Response } from "express";

/** Prosljeđuje greške iz async handlera u Express error middleware (Express 4 to ne radi sam). */
export const ah =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<any> | any): RequestHandler =>
  (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

/** Parsira pozitivan cijeli broj ili vraća null. */
export const toId = (v: unknown): number | null => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};
