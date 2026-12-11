# Dharan Bulls FC API

Express REST API with PostgreSQL and Prisma.

1. Install Node.js 20+ and run `npm install` in this folder.
2. Copy `.env.example` to `.env` and configure PostgreSQL and a strong JWT secret.
3. Run `npm run prisma:generate`.
4. Run `npx prisma migrate dev --name init` to create the database schema.
5. Start the API with `npm run dev`.

Endpoints: `GET /api/health`, `/api/players`, `/api/matches`, `/api/news`, `/api/sponsors`.

Admin authentication and write endpoints are planned for the next phase. Never expose database credentials in the client.
