# HR Connect backend
1. docker run -d --name hrmongo -p 27017:27017 mongo:7        (or use a MongoDB Atlas URI in .env)
2. cp .env.example .env   # set MONGO_URI and a long JWT_SECRET
3. npm install
4. npm run seed           # 1 admin, 2 HR, 20 employees + demo data
5. npm run dev            # API on http://localhost:5000
6. npm run smoke          # in a second terminal: role/security/leave-flow checks
Demo logins (password Demo@1234): admin@hrconnect.com, hr@hrconnect.com, employee@hrconnect.com
