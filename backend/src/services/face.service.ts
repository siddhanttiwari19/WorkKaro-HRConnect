import crypto from "crypto";
const KEY = () => Buffer.from(process.env.FACE_ENC_KEY || "", "hex"); // 32 bytes
export const THRESHOLD = Number(process.env.FACE_THRESHOLD ?? 0.45);

export function encrypt(v: number[]) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", KEY(), iv);
  const data = Buffer.concat([c.update(JSON.stringify(v)), c.final()]);
  return { data: data.toString("base64"), iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64") };
}
export function decrypt(p: { data: string; iv: string; tag: string }): number[] {
  const d = crypto.createDecipheriv("aes-256-gcm", KEY(), Buffer.from(p.iv, "base64"));
  d.setAuthTag(Buffer.from(p.tag, "base64"));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(p.data, "base64")), d.final()]).toString());
}
async function call(path: string, img: Buffer, extra: Record<string, string> = {}) {
  const fd = new FormData();
  fd.append("image", new Blob([new Uint8Array(img)]), "f.jpg");
  Object.entries(extra).forEach(([k, v]) => fd.append(k, v));
  const r = await fetch(process.env.FACE_URL + path, { method: "POST", headers: { "x-api-key": process.env.FACE_SERVICE_KEY! }, body: fd });
  const j: any = await r.json();
  if (!r.ok) throw Object.assign(new Error(j.detail || "Face service error"), { status: r.status === 401 ? 500 : 422 });
  return j;
}
export const embed = (img: Buffer) => call("/embed", img);
export const compare = (img: Buffer, ref: number[]) => call("/compare", img, { ref: JSON.stringify(ref) });
