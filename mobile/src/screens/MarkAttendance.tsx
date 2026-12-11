import { useRef, useState } from "react";
import { View, Text, Pressable, ActivityIndicator, StyleSheet } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as SecureStore from "expo-secure-store";
const API = process.env.EXPO_PUBLIC_API_URL!;

export default function MarkAttendance({ action = "checkin" }: { action?: "checkin" | "checkout" }) {
  const cam = useRef<CameraView>(null);
  const [perm, ask] = useCameraPermissions();
  const [msg, setMsg] = useState("Look straight at the camera"), [busy, setBusy] = useState(false), [ok, setOk] = useState<boolean | null>(null);

  if (!perm?.granted) return <View style={s.c}><Text style={s.t}>Camera access is needed to verify your face.</Text><Pressable style={s.b} onPress={ask}><Text style={s.bt}>Allow camera</Text></Pressable></View>;

  const shot = async () => (await cam.current!.takePictureAsync({ quality: 0.6, skipProcessing: true }))!.uri;
  async function run() {
    setBusy(true); setOk(null);
    try {
      const token = await SecureStore.getItemAsync("token"), H = { Authorization: `Bearer ${token}` };
      const { nonce, dir } = await (await fetch(`${API}/api/attendance/challenge`, { headers: H })).json();
      const neutral = await shot();
      setMsg(`Now slowly turn your head ${dir}`); await new Promise(r => setTimeout(r, 1800));
      const turn = await shot();
      setMsg("Verifying…");
      const fd = new FormData(); fd.append("nonce", nonce); fd.append("action", action);
      fd.append("neutral", { uri: neutral, name: "n.jpg", type: "image/jpeg" } as any);
      fd.append("turn", { uri: turn, name: "t.jpg", type: "image/jpeg" } as any);
      const r = await fetch(`${API}/api/attendance/mark-face`, { method: "POST", headers: H, body: fd }), j = await r.json();
      setOk(r.ok && j.verified); setMsg(r.ok ? (action === "checkin" ? `Attendance marked: ${j.record.status}` : `Checked out · ${j.record.hours} h`) : j.message);
    } catch { setOk(false); setMsg("Something went wrong. Please try again."); }
    setBusy(false);
  }
  return (
    <View style={s.c}>
      <CameraView ref={cam} facing="front" style={s.cam} />
      <Text style={[s.t, ok === true && { color: "#16A34A" }, ok === false && { color: "#DC2626" }]} accessibilityLiveRegion="polite">{msg}</Text>
      <Pressable style={[s.b, busy && { opacity: 0.5 }]} disabled={busy} onPress={run}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.bt}>{ok === false ? "Retry" : action === "checkin" ? "Mark Attendance" : "Check out"}</Text>}
      </Pressable>
    </View>);
}
const s = StyleSheet.create({ c: { flex: 1, padding: 20, gap: 16, alignItems: "center", justifyContent: "center" }, cam: { width: "100%", aspectRatio: 3 / 4, borderRadius: 28, overflow: "hidden" }, t: { fontSize: 17, textAlign: "center" }, b: { backgroundColor: "#4F46E5", paddingVertical: 15, paddingHorizontal: 34, borderRadius: 30 }, bt: { color: "#fff", fontWeight: "600", fontSize: 16 } });
