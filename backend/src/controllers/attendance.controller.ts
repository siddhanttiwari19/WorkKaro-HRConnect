import { Request, Response } from "express";
import crypto from "crypto";
import { Attendance, FaceProfile } from "../models/Face";
import { THRESHOLD, compare, decrypt, embed, encrypt } from "../services/face.service";
// import { audit } from "../services/audit.service";

const challenges = new Map<string, { nonce: string; dir: "left" | "right"; exp: number }>();
const attempts = new Map<string, number[]>();
const today = () => new Date().toISOString().slice(0, 10);

// HR/Admin: enroll reference photo (stores only the encrypted embedding, never the image)
export async function enroll(req: Request, res: Response) {
  const f = (req as any).file; if (!f) return res.status(400).json({ message: "Photo required" });
  const { embedding } = await embed(f.buffer);
  await FaceProfile.findOneAndUpdate({ employee: req.params.employeeId },
    { ...encrypt(embedding), enrolledBy: (req as any).user.id, enrolledAt: new Date() }, { upsert: true });
  res.json({ message: "Reference face enrolled" });
}

// Step 1: server issues a one-time liveness challenge
export function challenge(req: Request, res: Response) {
  const uid = (req as any).user.id, dir = Math.random() < 0.5 ? "left" : "right";
  const nonce = crypto.randomBytes(16).toString("hex");
  challenges.set(uid, { nonce, dir, exp: Date.now() + 60_000 });
  res.json({ nonce, dir });
}

// Step 2: two selfies (neutral + head turn). Both must match the reference, and the turn must be real.
export async function markFace(req: Request, res: Response) {
  const uid = (req as any).user.id, files = (req as any).files as Record<string, any[]>;
  const recent = (attempts.get(uid) ?? []).filter(t => Date.now() - t < 600_000);
  if (recent.length >= 5) return res.status(429).json({ message: "Too many attempts. Try again in 10 minutes." });
  attempts.set(uid, [...recent, Date.now()]);

  const ch = challenges.get(uid); challenges.delete(uid); // one use only
  if (!ch || ch.nonce !== req.body.nonce || ch.exp < Date.now()) return res.status(400).json({ message: "Session expired. Please retry." });
  const profile = await FaceProfile.findOne({ employee: uid }).select("+data +iv +tag");
  if (!profile) return res.status(403).json({ message: "No reference photo. Contact HR." });

  try {
    const ref = decrypt(profile as any);
    const a = await compare(files.neutral[0].buffer, ref), b = await compare(files.turn[0].buffer, ref);
    const turned = ch.dir === "left" ? b.yaw - a.yaw > 15 : a.yaw - b.yaw > 15; // yaw sign depends on camera mirroring; calibrate once
    const ok = a.similarity >= THRESHOLD && b.similarity >= THRESHOLD && turned;
    // await audit(uid, ok ? "ATTENDANCE_FACE_OK" : "ATTENDANCE_FACE_FAIL", "Attendance");
    if (!ok) return res.status(403).json({ verified: false, message: turned ? "Face did not match. Please retry." : "Liveness check failed. Please retry." });

    const now = new Date(), type = req.body.action === "checkout" ? "checkout" : "checkin";
    let rec = await Attendance.findOne({ employee: uid, date: today() });
    if (type === "checkin") {
      if (rec) return res.status(409).json({ message: "Already checked in today" });
      const late = now.getHours() * 60 + now.getMinutes() > 9 * 60 + 30;
      rec = await Attendance.create({ employee: uid, date: today(), checkIn: now, status: late ? "Late" : "Present", similarity: Math.min(a.similarity, b.similarity) });
    } else {
      if (!rec?.checkIn || rec.checkOut) return res.status(409).json({ message: "No open check-in found" });
      rec.checkOut = now; rec.hours = +((+now - +rec.checkIn) / 36e5).toFixed(2); await rec.save();
    }
    res.json({ verified: true, record: rec });
  } catch (e: any) { res.status(e.status ?? 500).json({ message: e.message }); }
}
