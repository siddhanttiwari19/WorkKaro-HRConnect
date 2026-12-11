import jwt from "jsonwebtoken";
import { cfg } from "../config";
import { AuditLog, Notification } from "../models";
export const pick = (o: any, keys: string[]) => Object.fromEntries(keys.filter(k => o && o[k] !== undefined).map(k => [k, o[k]]));
export const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const sign = (u: any, remember = false) => jwt.sign({ id: String(u._id), v: u.tokenVersion }, cfg.jwt, { expiresIn: remember ? "30d" : "1d" });
export const audit = (req: any, action: string, resource: string, resourceId?: any) =>
  AuditLog.create({ user: req.user?.id, userName: req.user?.name, role: req.user?.role, action, resource, resourceId: resourceId && String(resourceId), ip: req.ip }).catch(() => null);
export const notify = (users: any[], title: string, body: string, type = "general") => Notification.insertMany(users.map(user => ({ user, title, body, type })));
export const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
export const days = (a: Date, b: Date) => Math.max(1, Math.round((+b - +a) / 864e5) + 1);
