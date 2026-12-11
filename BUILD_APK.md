# Run & build
## 1. Face service (Python 3.10+)
cd face-service && pip install -r requirements.txt
export FACE_SERVICE_KEY=$(openssl rand -hex 16)
uvicorn main:app --port 8001
## 2. Backend .env
FACE_URL=http://localhost:8001  FACE_SERVICE_KEY=<same>  FACE_ENC_KEY=$(openssl rand -hex 32)  FACE_THRESHOLD=0.45
## 3. Mobile APK (cloud build, free Expo account)
cd mobile && npm i -g eas-cli && eas login
eas build -p android --profile preview      # edit EXPO_PUBLIC_API_URL in eas.json first (HTTPS backend)
# download the .apk from the link and rename it HRConnect.apk
