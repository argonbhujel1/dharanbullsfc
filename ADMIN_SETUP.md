# Dharan Bulls FC Admin Setup

The admin panel is available at `/admin`. It uses the Express API and PostgreSQL database.

## 1. Deploy the API

Deploy the `server` directory to a Node.js host (Render, Railway, or another Node host).

- Root directory: `server`
- Build command: `npm install && npm run prisma:generate && npm run db:push`
- Start command: `npm start`

Set these environment variables on the API service:

- `NODE_ENV=production`
- `DATABASE_URL`: PostgreSQL connection string (Neon is supported)
- `JWT_SECRET`: long random secret, at least 32 characters
- `CLIENT_ORIGIN`: exact deployed frontend origin, e.g. `https://dharanbullsfc.vercel.app`
- `ADMIN_NAME`: initial administrator name
- `ADMIN_EMAIL`: initial administrator email
- `ADMIN_PASSWORD`: unique password with at least 12 characters

After the first deployment and database sync, open the service Shell and run:

```bash
npm run admin:create
```

This creates or resets the initial SUPER_ADMIN account using the environment variables above. Keep the password private and do not commit secrets to GitHub.

## 2. Connect Vercel frontend

In Vercel → Project → Settings → Environment Variables, add:

- Name: `VITE_API_URL`
- Value: your API origin, e.g. `https://your-api-service.onrender.com` (do not add `/api`)

Apply it to Production and Preview as needed, save, then redeploy the frontend.

## 3. Admin features

The dashboard supports sign-in, overview counts, create/edit/delete for players, fixtures/results, news, sponsors and gallery entries. Images are currently managed by image URLs; a Cloudinary upload integration can be added separately.

The API uses bcrypt password hashing, rate-limited login, JWT in an HTTP-only cookie, CORS allowlisting and protected write endpoints. Production cross-origin cookies require HTTPS and the exact frontend origin in `CLIENT_ORIGIN`.
