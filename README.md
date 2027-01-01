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

On your computer no real emails are sent. The API shows each one in its log, so look there for the links.

To open the admin area, register on the website, confirm your email with the link in the log and then run `npm run make-owner -- you@example.com`. On a server that does not send emails, add `--confirm-email` to skip the link. Only do that for an account you registered yourself.

For sample gear, run `npx tsx src/modules/equipment/sample-data.ts` in `backend`. It only works on a local database.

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

## Production

The live site runs on Railway too, in the environment `production`, with its own database.

- A merge never changes it. To release, tag a commit of `main` with `git tag v1.0.0` and `git push origin v1.0.0`. All checks run again before it goes online.
- Emails about errors go to `ALERT_EMAIL`, at most one an hour. Everything we log with `logger.error` counts, so use `logger.warn` for things that fix themselves. Keep names and emails out of the message, and put the error in `err`.
- `npm run db:backup` saves a database in `backups/`, and `npm run db:restore -- <file>` puts it in an empty one. Set `BACKUP_URL` and `RESTORE_URL` in `backend/.env`. Docker must be running. Backups hold customer data, so never commit or share them.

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

## Website style

The colours, fonts and shared sizes are in `frontend/src/app/globals.css`. Please use these instead of new ones:

- Colours: `primary`, `muted` and the other shadcn names, or the brand colours `night`, `ridge`, `lake`, `mist`, `ice` and `snow`
- `PageTitle` for the title of a page, and the `poster` class for other big titles
- `wrap` for the page width
- `AdminList` for an admin page with a search and a long list, such as the customers. For a new admin page, add its link to `adminNav` in `frontend/src/lib/site.ts`
- `ConfirmButton` for a button that asks first, such as Disable
- `dark` on the wrapper of a dark section, so buttons and text switch by themselves
- The website has a light and a dark theme. The names above work in both, but check your page in each one

## Languages

The website is in English and Sinhala. The switch in the header saves the choice in a cookie, and the server sends the page in that language.

- Put the texts of your module in one file, such as `frontend/src/texts/equipment.ts`, like `layout.ts` there. English must be complete. A missing Sinhala text shows the English one.
- In a client component use `const t = useText(equipmentTexts)` from `@/lib/language`. In a server component use `const t = await getText(equipmentTexts)` from `@/lib/language-server`. Then write `t('title')`.
- Write `{name}` in a text for a part that changes, and call `t('hello', { name })`. Never join pieces of a sentence, because the order is different in Sinhala.
- Messages from a form check or the API stay English in the code. Add the Sinhala in `shared/src/messages.ts`, and show them with `useMessage` from `@/lib/language`. `SimpleForm` does that by itself.
- The admin pages stay in English for now.

## Emails

Call `queueEmail` from `backend/src/lib/email-queue.ts` in the same transaction as the change. The email goes out a moment later, and is tried again for almost a day when it fails, so it never breaks a booking.

Keep secret links and codes out of the queue, because its text is saved in the database. Send those after the transaction with `sendEmail`, like the account emails do. If you answer the request first, wrap the send in `inBackground`, so a server that is stopping waits for it.

Emails that could not be sent stay in the `QueuedEmail` table with the reason. To send real emails, set `RESEND_API_KEY` and `EMAIL_FROM` in `backend/.env`. Be careful: with your own domain they go to real people.

On the first day of the month at 6:00 in Sri Lanka, every owner gets last month's report. `SentReport` remembers which months went out, so a restart never sends one twice.

## Photos and payment slips

Files are kept on Cloudinary. Set `CLOUDINARY_URL` in `backend/.env` to try it. Without it the rest of the API still works. Files can be up to 5 MB, and the API looks inside them to check the real type.

- Product photos: call `uploadPhoto` from `frontend/src/features/equipment/upload-photo.ts` and save the `fileId` with your product. `files.photoUrl(fileId, width)` in the API gives the address to show.
- Payment slips: in your route, add `receiveFile` after the permission check, then call `files.saveSlip(receivedFile(req, SLIP_TYPES))` and save the id. Both helpers are in `backend/src/modules/equipment/uploads/receive-file.ts`.
- Slips are private. `files.slipLink(id)` gives a link that works for 5 minutes. Check `payment:review` before you make one, and never save or log the link.

`files` comes from `createApp`. Pass it to your router like `equipmentRouter` does.

## Business settings

The owner can change the hold time, the smallest advance, the deposit and the refund rules. Never write these numbers in the code. When you make a booking, call `getSettings` from `backend/src/modules/platform/settings/settings.service.ts` in the same transaction and save its `id` with the booking. Later, read the rules of that booking with `getSettingsById`, because a change only affects new bookings. Saved rules can never be edited or deleted, not even in the database. `refundPercent` in shared works out how much a cancelled booking gives back. The website reads the rules from `GET /api/v1/settings`.

## Counting what is booked

To know how much is left, call `getReservedQuantity` from `backend/src/modules/booking/reserved-quantity.service.ts` and take the answer off your own total. It is the largest quantity that is out at one moment inside your dates, so bookings that follow each other are not added together. Pass the open transaction, so the check and the save share one lock. It leaves out holds that ended, and it counts overdue gear until staff complete the booking. For gear, add the rentals and the sales, because both use the same stock.

## Booking without an account

A visitor confirms their email with a code, and later opens the booking with a private link. The code is in `backend/src/modules/booking/guest/`, and the checks are in `shared/src/guest.ts`.

1. The checkout calls `POST /api/v1/guest/code`, then `POST /api/v1/guest/code/check`. The answer has a `proof`, which the website sends with the booking. It works for one hour. On the website, `GuestDetailsStep` in `frontend/src/features/booking/guest-details.tsx` does all of this and gives you the details with the `proof`.
2. When you make the booking, look for the `checkoutKey` first. If it is new, call `claimGuestProof` in the same transaction and save the `userId` it returns. If the booking fails, the proof can be used again.
3. After the transaction, call `sendBookingLink` inside `inBackground`. The link opens `/booking#<token>`.
4. On that page, `POST /api/v1/guest/booking` gives the booking. For a slip, get the booking with `findBookingByLink`.

Save `customerEmail` as `emailSchema` returns it. Then the bookings join the account by themselves when the person signs up and confirms that email.

## Gear stock and prices

Import `equipmentProvider` from `backend/src/modules/equipment/stock.service.ts`. It works for renting and buying, and leaves out damaged, booked and sold gear. Pass the open transaction, and hold the `stockKey` lock while you check and save.

For a rental, `unitPrice` is the price for one day. Always use `total`, because it already includes the days and the quantity. One day is up to 36 hours, and each extra day adds 24 hours.

## Change history

The owner can see who changed what in the admin area. Call `recordAudit` for payment decisions, cancellations, deletes, role changes and price changes. Use the same transaction as the change, and add your action to `AUDIT_ACTIONS` in `shared/src/audit.ts`. Entries can never be edited or deleted, not even in the database, so keep passwords, tokens and links out of them.

## Dashboard and reports

A booking counts on the day it was made, in Sri Lanka time. Which bookings count, and which ones bring in money, is only written in `backend/src/modules/platform/booking-totals.ts`. Use it too when you show totals of bookings, so all pages show the same numbers. `createReportPdf` shows how to make a PDF with `pdfkit`, and `createReportExcel` how to make an Excel file.

## Contributing

- Work on a branch such as `feature/equipment-list` and open a pull request into `main`.
- Every pull request needs one approval and a green CI run.
- Changes to `shared/`, `schema.prisma` and other shared files need Gayash's review.
- Never commit `.env` files.
