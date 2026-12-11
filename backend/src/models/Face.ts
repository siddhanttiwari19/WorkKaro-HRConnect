import { Schema, model, Types } from "mongoose";
export const FaceProfile = model("FaceProfile", new Schema({
  employee: { type: Types.ObjectId, ref: "User", unique: true, required: true },
  data: { type: String, required: true, select: false }, // AES-256-GCM encrypted embedding (no photo stored)
  iv: { type: String, select: false }, tag: { type: String, select: false },
  enrolledBy: { type: Types.ObjectId, ref: "User" }, enrolledAt: { type: Date, default: Date.now },
}));
export const Attendance = model("Attendance", new Schema({
  employee: { type: Types.ObjectId, ref: "User", index: true, required: true },
  date: { type: String, index: true }, // YYYY-MM-DD
  checkIn: Date, checkOut: Date, hours: Number,
  status: { type: String, enum: ["Present", "Late", "Absent", "WFH"], default: "Present" },
  method: { type: String, default: "face" }, similarity: Number,
}, { timestamps: true }).index({ employee: 1, date: 1 }, { unique: true }));
