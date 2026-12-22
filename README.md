# Star Night Camping

Camping gear rental, camping packages and tuk tuk safari booking system.

## Features

- Camping gear rental and purchase
- Camping packages (food, drinks, bonfire)
- Tuk tuk safari bookings
- Customer dashboard, reviews, gallery
- Bank transfer / pay at location
- Admin panel, reports (monthly / yearly)

## Tech stack

TypeScript, Next.js, Node.js, Express, PostgreSQL, Prisma, Zod, Tailwind CSS, shadcn/ui

## Getting started

You need Node.js 24 and Docker Desktop.

1. Clone the repo and run `npm install`
2. Copy `backend/.env.example` to `backend/.env`
3. Copy `frontend/.env.example` to `frontend/.env.local`
4. Start the database with `npm run db:up`
5. Create the tables with `npm run db:migrate`
6. Start everything with `npm run dev`

The website runs on http://localhost:23000 and the API on http://localhost:24000.
Open http://localhost:23000/status to check that the website, API and database are connected.

The ports are high on purpose: Windows often reserves common ones such as 3000.

To open the admin area, register on the website and then run `npm run make-owner -- you@example.com`.

No Docker? Create your own Neon branch and put its URLs in `backend/.env`.

## Folder structure

| Folder      | What is inside                                                          |
| ----------- | ----------------------------------------------------------------------- |
| `frontend/` | Next.js website and admin panel                                         |
| `backend/`  | Express API and database schema, one folder per module in `src/modules` |
| `shared/`   | Zod schemas and types used by both                                      |

## Staging

Staging is our online test copy. It runs on Railway with a Neon database, and every merge to `main` goes there by itself. Use test data only.

- `.railway/railway.ts` describes the two servers. A change to it takes effect after `railway config apply`, not after the merge.
- The API has no public address. The website passes `/api` requests on to it (`frontend/src/proxy.ts`).
- New migrations run before the new API version starts. If one fails, the old version stays online.
- Database passwords are only in Railway.

## Commands

| Command                         | What it does                                       |
| ------------------------------- | -------------------------------------------------- |
| `npm run dev`                   | Run the website and API, restarting on changes     |
| `npm run lint`                  | Check code quality                                 |
| `npm run typecheck`             | Check types                                        |
| `npm test`                      | Run the tests. The database must be running        |
| `npm run format`                | Format all files                                   |
| `npm run build`                 | Build for production                               |
| `npm run db:migrate`            | Create and apply a migration after a schema change |
| `npm run make-owner -- <email>` | Make an existing account an owner                  |
| `npm run db:studio`             | Browse the database                                |

## Contributing

- Work on a branch such as `feature/equipment-list` and open a pull request into `main`.
- Every pull request needs one approval and a green CI run.
- Changes to `shared/`, `schema.prisma` and other shared files need Gayash's review.
- Never commit `.env` files.
