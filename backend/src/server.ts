import fs from "fs";
import mongoose from "mongoose";
import { app } from "./app";
import { cfg } from "./config";
fs.mkdirSync("uploads/docs", { recursive: true });
mongoose.connect(cfg.mongo).then(() => app.listen(cfg.port, () => console.log(`HR Connect API on :${cfg.port}`))).catch(e => { console.error("Database connection failed:", e.message); process.exit(1); });
