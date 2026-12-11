import { Router } from "express";
import { allow, http } from "../middleware";
import { audit, esc, pick } from "../utils";
type O = { name: string; fields: string[]; write?: string[] | null; read?: string[]; populate?: any; search?: string[]; filters?: string[]; scope?: (req: any) => any; onCreate?: (req: any, b: any) => any; after?: (req: any, doc: any, kind: string) => any };
export function crud(M: any, o: O) {
  const r = Router(), scope = (req: any) => (o.scope ? o.scope(req) : {});
  if (o.read) r.use(allow(...o.read));
  r.get("/", async (req: any, res) => {
    const page = Math.max(1, +req.query.page || 1), limit = Math.min(100, +req.query.limit || 20), f: any = { ...scope(req) };
    (o.filters || []).forEach(k => { if (req.query[k]) f[k] = String(req.query[k]); });
    if (req.query.q && o.search) f.$or = o.search.map(k => ({ [k]: { $regex: esc(String(req.query.q)), $options: "i" } }));
    const [items, total] = await Promise.all([M.find(f).populate(o.populate || "").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), M.countDocuments(f)]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  });
  r.get("/:id", async (req: any, res) => { const d = await M.findOne({ _id: req.params.id, ...scope(req) }).populate(o.populate || "").lean(); if (!d) throw http(404, "Not found"); res.json(d); });
  if (o.write !== null) {
    const w = allow(...(o.write || ["HR", "Admin"]));
    r.post("/", w, async (req: any, res) => { const d = await M.create({ ...pick(req.body, o.fields), ...(o.onCreate ? o.onCreate(req, req.body) : {}) }); await audit(req, `Created ${o.name}`, o.name, d._id); await o.after?.(req, d, "create"); res.status(201).json(d); });
    r.put("/:id", w, async (req: any, res) => { const d = await M.findByIdAndUpdate(req.params.id, pick(req.body, o.fields), { new: true, runValidators: true }); if (!d) throw http(404, "Not found"); await audit(req, `Updated ${o.name}`, o.name, d._id); await o.after?.(req, d, "update"); res.json(d); });
    r.delete("/:id", w, async (req: any, res) => { const d = await M.findByIdAndDelete(req.params.id); if (!d) throw http(404, "Not found"); await audit(req, `Deleted ${o.name}`, o.name, d._id); res.json({ message: "Deleted" }); });
  }
  return r;
}
