import "dotenv/config";
const need = (k: string) => { const v = process.env[k]; if (!v) throw new Error(`Missing env ${k}`); return v; };
export const cfg = { port: +(process.env.PORT || 5000), mongo: need("MONGO_URI"), jwt: need("JWT_SECRET"), origins: (process.env.CORS_ORIGINS || "*").split(",") };
