import os, json, numpy as np, cv2
from fastapi import FastAPI, UploadFile, File, Form, Header, HTTPException
from insightface.app import FaceAnalysis

app = FastAPI()
KEY = os.environ["FACE_SERVICE_KEY"]
fa = FaceAnalysis(name="buffalo_l", providers=["CPUExecutionProvider"])
fa.prepare(ctx_id=-1, det_size=(640, 640))

async def analyse(image: UploadFile, key: str):
    if key != KEY:
        raise HTTPException(401, "Unauthorized")
    img = cv2.imdecode(np.frombuffer(await image.read(), np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(400, "Invalid image")
    faces = fa.get(img)
    if len(faces) != 1:
        raise HTTPException(422, "Exactly one face must be visible")
    f = faces[0]
    if f.det_score < 0.7 or min(f.bbox[2] - f.bbox[0], f.bbox[3] - f.bbox[1]) < 110:
        raise HTTPException(422, "Face is too small or unclear")
    return f

@app.post("/embed")
async def embed(image: UploadFile = File(...), x_api_key: str = Header("")):
    f = await analyse(image, x_api_key)
    return {"embedding": f.normed_embedding.tolist(), "yaw": float(f.pose[1])}

@app.post("/compare")
async def compare(image: UploadFile = File(...), ref: str = Form(...), x_api_key: str = Header("")):
    f = await analyse(image, x_api_key)
    sim = float(np.dot(f.normed_embedding, np.array(json.loads(ref), dtype=np.float32)))
    return {"similarity": sim, "yaw": float(f.pose[1])}
