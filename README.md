# WorkKaro (HR Connect)

A modern HR management platform for employees, HR managers and admins: attendance with face verification, leave management, performance and goals, messaging, announcements, documents, analytics, onboarding and an AI HR assistant.

Role-based access: **Employee**, **HR Manager** and **Admin** each get their own menu and permissions.

## Screenshots

### Role-wise login
Choose Employee, HR or Admin, then sign in.

![Login page]<img width="2366" height="1266" alt="Screenshot 2026-12-11 105405" src="https://github.com/user-attachments/assets/67f174a1-744e-485c-a2c3-3809081ed921" />


### Dashboard
Time tracker, weekly progress, onboarding checklist, calendar and quick stats, with dark mode.

![Employee dashboard]<img width="1372" height="880" alt="image" src="https://github.com/user-attachments/assets/64d2539e-c0aa-4658-8289-e0d40aa539ea" />


### Attendance with face verification
Employees tap **Mark Attendance**, scan their face and turn their head. Attendance is marked only if the face matches the registered photo. A mismatch marks nothing and asks the employee to retry.

![Face verification]<img width="1375" height="868" alt="image" src="https://github.com/user-attachments/assets/4bb18fd1-cc85-4dbb-a06c-6813ac488bdf" />


> In the website demo the face match is simulated. Real matching runs on the backend face service (InsightFace).

## Features

| Area | What it does |
|---|---|
| Authentication | JWT login, bcrypt passwords, role checks, logout from all devices, rate-limited login |
| Employee | Dashboard, attendance, leave requests, goals and reviews, messages, documents, notifications, AI assistant, settings, profile photo (add or remove) |
| HR Manager | Everything above plus people management, leave approvals, attendance corrections and CSV export, department broadcasts, document upload, announcements, analytics |
| Admin | Everything HR can do plus departments, HR accounts and audit logs |
| Face attendance | Live selfie plus a head-turn check, compared with the registered photo. Only an encrypted face embedding is stored, never the photo |
| Analytics | Department distribution, attendance trend, leave trend, performance distribution, joining trend, AI insights |
| Culture | Employee of the Month, anonymous feedback, onboarding and offboarding checklists |
| Appearance | Light, dark and system theme |

## Project structure

```
website/        Full web app (single file, open in a browser). Runs on built-in demo data
backend/        Express + TypeScript + MongoDB REST API
face-service/   Python FastAPI service for face verification (InsightFace)
mobile/         Expo config and the camera attendance screen for the Android app
docs/           Screenshots
render.yaml     Render deployment blueprint
```

## Tech stack

- **Website:** HTML, CSS, JavaScript
- **Backend:** Node.js, Express, TypeScript, MongoDB, Mongoose, JWT, bcrypt, Zod
- **Face verification:** Python, FastAPI, InsightFace (ArcFace embeddings)
- **Mobile:** React Native with Expo, expo-camera

## Run locally

Requirements: Node.js 18 or newer, and Docker or a MongoDB Atlas account.

**Website** (no install):
```
npx serve website
```
Pick a role on the login page. Any password of 4 or more characters works.

**Backend:**
```
cd backend
docker run -d --name hrmongo -p 27017:27017 mongo:7
cp .env.example .env
```
Set `JWT_SECRET` in `.env` to a long random value, then:
```
npm install
npm run seed
npm run dev
```
The API runs at `http://localhost:5000`.

Demo logins for the backend (password `Demo@1234`):

| Role | Email |
|---|---|
| Admin | admin@hrconnect.com |
| HR | hr@hrconnect.com |
| Employee | employee@hrconnect.com |

`npm run seed` wipes the database. Never run it on real data.

**Face service (optional):**
```
cd face-service
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
set FACE_SERVICE_KEY=mykey123
uvicorn main:app --port 8001
```
On Mac or Linux use `source venv/bin/activate` and `export` instead of `set`. Then set `FACE_URL`, `FACE_SERVICE_KEY` and `FACE_ENC_KEY` in `backend/.env`.

## Environment variables (backend)

| Variable | Purpose |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Long random secret for login tokens |
| `CORS_ORIGINS` | Allowed website address (use your real address in production) |
| `FACE_URL` | Address of the face service |
| `FACE_SERVICE_KEY` | Shared secret between the API and the face service |
| `FACE_ENC_KEY` | 64 hex characters, used to encrypt face embeddings. Keep it safe: losing it means faces must be registered again |
| `FACE_THRESHOLD` | Match strictness, default `0.45` |
| `ANTHROPIC_API_KEY` | Optional, for the AI assistant. Built-in answers are used without it |

Never commit your `.env` file.

## Tests

With the backend and database running:
```
cd backend
npm run smoke
node scripts/smoke2.mjs
```
These run 46 checks covering login security, role restrictions, leaves, attendance, announcements, documents, messages, analytics, feedback and logout.

## Deploy on Render

`render.yaml` deploys the website, the API and the private face service together. The face service needs a paid plan with about 2 GB of memory. Steps:

1. Push the project to GitHub.
2. Create a free MongoDB Atlas cluster and copy its connection string.
3. In Render choose **New**, then **Blueprint**, pick the repo and enter `MONGO_URI`, `CORS_ORIGINS` and `FACE_ENC_KEY`.
4. Check `https://YOUR-API.onrender.com/api/health`.

## Current status

- **Backend:** tested on a real MongoDB, all checks pass.
- **Website:** tested in a simulated browser across all three roles. It runs on demo data and is not yet connected to the backend.
- **Face service:** written but not yet tested with real photos.
- **Android app:** build configuration and the camera attendance screen are included. The full mobile app and the APK are not built yet.

## Security notes

- Passwords are hashed with bcrypt and tokens expire.
- Face photos are never stored, only encrypted embeddings.
- The head-turn check stops a held-up photo but not a video replay. Production use should add a dedicated liveness service.
- Uploaded files are stored on local disk. Hosted use needs cloud storage such as S3 or Cloudinary.

## Licence

Add your licence here.
