import { NextFunction, Response } from "express";
import jwt from "jsonwebtoken";
import { ZodError } from "zod";
import { cfg } from "../config";
import { User } from "../models";
export const http = (status: number, message: string) => Object.assign(new Error(message), { status });
export const auth = async (req: any, _r: Response, next: NextFunction) => {
  const h = req.headers.authorization || "", t = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!t) throw http(401, "Please sign in");
  let p: any; try { p = jwt.verify(t, cfg.jwt); } catch { throw http(401, "Session expired. Please sign in again."); }
  const u: any = await User.findById(p.id).select("role name status tokenVersion");
  if (!u || u.status !== "Active" || u.tokenVersion !== p.v) throw http(401, "Session expired. Please sign in again.");
  req.user = { id: String(u._id), role: u.role, name: u.name }; next();
};
export const allow = (...roles: string[]) => (req: any, _r: Response, next: NextFunction) => { if (!roles.includes(req.user.role)) throw http(403, "You do not have access to this."); next(); };
export const sanitize = (req: any, _r: Response, next: NextFunction) => { const s = (o: any): void => { if (o && typeof o === "object") for (const k of Object.keys(o)) { if (k.startsWith("$") || k.includes(".")) delete o[k]; else s(o[k]); } }; s(req.body); s(req.query); next(); };
export const errorHandler = (e: any, _q: any, res: Response, _n: NextFunction) => {
  if (e instanceof ZodError) return res.status(400).json({ message: e.issues[0].message });
  if (e.name === "CastError" || e.name === "ValidationError") return res.status(400).json({ message: "Invalid data submitted." });
  if (e.code === 11000) return res.status(409).json({ message: "That record already exists." });
  const s = e.status || 500; if (s === 500) console.error(e);
  res.status(s).json({ message: s === 500 ? "Something went wrong. Please try again." : e.message });
};
