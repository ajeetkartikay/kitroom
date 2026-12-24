# KitRoom

[![CI](https://github.com/ajeetkartikay/kitroom/actions/workflows/ci.yml/badge.svg)](https://github.com/ajeetkartikay/kitroom/actions/workflows/ci.yml)

**[Open the live demo](https://kitroom-y7fa.onrender.com)** and use the two demo buttons on the sign-in page. If nobody has used it for a while, the first load takes about a minute, because the free server goes to sleep.

KitRoom is a MERN app for lending out sports equipment at a college club. Members see what is on the shelf and request it. Managers issue it, take it back, and see what is late.

I lead SportTec, the sports club at IIIT Kottayam. A shared equipment room has to answer three questions at any moment: what is on the shelf, who has the rest, and when is it due back? KitRoom answers them, and makes sure the same bat is never promised to two people.

![The manager's desk](docs/screenshots/desk.png)

## Run it yourself in two commands

You need Node.js 22.12 or newer. You do not need to install MongoDB or set anything up.

```bash
npm install
npm run demo
```

Open http://localhost:5173 and use the two demo buttons on the sign-in page. The first run downloads a temporary MongoDB, so give it a minute. The data is reset each time.

| Role | Email | Password |
| --- | --- | --- |
| Manager | manager@kitroom.test | demo1234 |
| Member | asha@kitroom.test | demo1234 |

**See the live updates**, here or in the online demo: put two windows side by side, one of them private. Sign in as the manager in one and as the member in the other. Request a volleyball as the member, and watch it appear on the manager's desk by itself. Issue it, and the member is told at once.

## Features

**Members**
- Create an account with a roll number, phone and address, confirmed by a code sent to their email
- Search and filter equipment, with live stock for each item
- Request a quantity for a number of days, within each item's limits
- Follow each loan from request to return, and cancel a request that has not been answered
- Get told the moment a request is approved or rejected, and see which manager to call

- Join the waitlist when an item is out, see their place in line, and get the item put aside when it is their turn

**Managers**
- Apply with a staff ID and position; a current manager has to approve
- See new requests appear live, then issue or reject them, oldest first
- See the phone and address of each borrower
- See where every unit is: on the shelf, out on loan, or held for collection
- Read a log of who did what, with old and new values, filtered by type, text and date
- See the week ahead: what is due back on each day, and what is late
- Take equipment back and record damaged or lost units, which leave the inventory
- See what is out, what is overdue and what is borrowed most
- Download all the loans in a desk tab as a CSV file, with dates in Indian time
- Add, edit and archive equipment

**Rules the server enforces**
- Stock can never go below zero, even when several managers act at once
- A member has at most one open request or loan per item
- Returned units go to the first person in line, and nobody can overtake them
- A held item that is not collected in 24 hours goes to the next person
- A member with overdue equipment cannot request more
- The due date is counted from handover, not from the request

**Made to feel quick**
- Light and dark themes, a sidebar you can resize or collapse on a computer, and a tab bar on a phone
- The equipment picture grows into the request form, and lists glide when something is handled
- Numbers roll when stock changes, and the banner takes on the colours of the chosen sport
- All movement stops for people who ask their device for less motion

Every item has a small animated scene of its sport, played on a court with the real markings. The scenes are SVG drawn in code, with no image or video files. The balls follow the exact position of each hand, bat and racket, and tests check that they meet. The scenes stop when off screen, when paused, and for people who prefer less motion. Below each scene, a filled dot is one unit on the shelf and an empty dot is one that is out.

| Equipment | Request |
| --- | --- |
| ![Equipment list](docs/screenshots/equipment.png) | ![Request form](docs/screenshots/request.png) |
| **Dark theme** | **On a phone** |
| ![Dark theme](docs/screenshots/dark.png) | <img src="docs/screenshots/mobile.png" width="260" alt="Phone layout"> |
| **Joining the waitlist** | **Activity log** |
| ![Waitlist](docs/screenshots/waitlist.png) | ![Activity](docs/screenshots/activity.png) |
| **Inventory** | **Taking equipment back** |
| ![Inventory](docs/screenshots/inventory.png) | ![Return form](docs/screenshots/return.png) |

## Technologies

| Part | Used |
| --- | --- |
| Frontend | React 19, React Router, TanStack Query, Vite, plain CSS, View Transitions API |
| Backend | Node.js, Express 5, Server-Sent Events (live updates), Zod (validation), Nodemailer, JSON Web Tokens, bcrypt |
| Database | MongoDB with Mongoose |
| Quality | Vitest, Supertest, mongodb-memory-server, ESLint, GitHub Actions |

## Architecture

```mermaid
flowchart LR
  UI[React pages] --> Q[TanStack Query] --> R[Express routes]
  R --> M[Auth, role and validation middleware] --> S[Services: business rules]
  S --> D[(MongoDB)]
  R -. live updates .-> Q
```

```
server/
  src/routes/       URLs, and who may call them
  src/middleware/   session check, validation, error handling
  src/services/     business rules; the only code that changes data
  src/models/       Mongoose schemas and indexes
  src/validation/   Zod schemas for every request
  scripts/          demo, seed, make-manager, check-stock
  tests/            API and concurrency tests
client/
  src/pages/        one file per screen
  src/components/   shared parts
  src/context/      signed-in user, notifications
  src/api/          the only file that calls fetch
```

### Life of a loan

```mermaid
stateDiagram-v2
  [*] --> requested: member asks
  requested --> issued: manager issues, stock goes down
  [*] --> waiting: nothing on the shelf
  waiting --> held: first in line, stock put aside
  waiting --> rejected: club no longer owns enough
  held --> issued: collected
  held --> expired: not collected in time
  requested --> rejected: manager
  requested --> cancelled: member
  issued --> returned: manager takes back, stock goes up
```

### Decisions worth explaining

- **Taking stock is one atomic update.** Issuing runs `findOneAndUpdate({ available: { $gte: qty } }, { $inc: { available: -qty } })`. A separate read and write would let two managers both see "1 left" and both hand it out.
- **Each status change includes the old status in its filter.** If two people act on one loan, one succeeds and the other gets a clear 409.
- **No multi-document transactions.** They need a replica set, and a plain local MongoDB is not one. Instead, writes are ordered so that a crash between them leaves stock too low, never too high. `npm run check-stock` finds any mismatch.
- **An account exists only after the email is confirmed.** The form is kept in a separate `signups` collection that MongoDB empties by itself after 15 minutes. Codes are stored as a keyed hash, and five wrong tries end a code.
- **Contact details are shared narrowly.** Managers see a borrower's phone and address. A member sees only the phone of the manager who handled their loan. Tests check this.
- **Nobody can make themselves a manager.** The sign-up form creates an application, not a role. Otherwise any student could approve their own requests. The first manager is made on the server with `npm run make-manager`.
- **The waitlist is a loan status, not a second list.** Someone in line has a loan with the status `waiting`. This reuses the history, the permissions and the "one open loan per item" index. When units return, `serveQueue` takes the stock first and then moves the loan, so two requests can never give one unit to two people.
- **Nobody waits for units the club no longer owns.** If damage or an edit lowers the total below what someone in line asked for, their loan is closed as `rejected`, with the reason in its history. They are told, and the next person is served. If the units are only out on loan, they keep their place and nobody overtakes them.
- **Uncollected holds end on the server.** A check runs every minute, whether or not anyone has the site open. It also restarts a queue that got stuck, for example after a crash.
- **Live updates use Server-Sent Events, not WebSockets.** Updates only go from server to browser. The event says only that something changed; each browser then asks the normal API, so permission checks still decide what it sees.
- **Movement uses the browser, not an animation library.** `lib/motion.js` has three small helpers: View Transitions for the picture that grows into a form, FLIP for lists that glide, and a tour of the sports on the sign-in page. Browsers without View Transitions simply show the new state.
- **Themes are CSS variables.** Dark mode changes one block of colours in `styles.css`, and no component knows which theme is on.
- **Overdue is calculated, not stored.** There is no scheduled job, and the value cannot go stale.
- **Sessions use an httpOnly, SameSite=strict cookie.** Page scripts cannot read the token. The user is loaded on every request, so role changes apply at once.

## Setup with your own MongoDB

1. Install the packages: `npm install`
2. Copy `server/.env.example` to `server/.env`. Set `MONGODB_URI` (local or Atlas) and `JWT_SECRET`. Without `SMTP_URL`, sign-up codes are printed in the terminal; with it, they are emailed.
3. Optional: load sample data with `npm run seed`. It refuses to touch a database that already has data unless you add `-- --reset`, which **deletes everything in it**.
4. Start both parts: `npm run dev`, then open http://localhost:5173

New accounts are always members. To make someone a manager: `npm run make-manager -- someone@example.com`

| Command | What it does |
| --- | --- |
| `npm test` | Runs all tests |
| `npm run lint` | Checks the code style |
| `npm run build` | Builds the frontend |
| `npm start` | Runs the API. With `NODE_ENV=production` it also serves the built frontend |
| `npm run check-stock` | Compares stock counts with the loans |

### Put a demo online

The [live demo](https://kitroom-y7fa.onrender.com) runs on [Render](https://render.com) with MongoDB Atlas, set up by `render.yaml`. To make your own, choose **New > Blueprint**, pick this repository, and paste the address of a MongoDB Atlas cluster when asked for `MONGODB_URI`.

It runs with `DEMO_MODE=true`: the sample data is loaded again at every start, and sign-up codes appear on the screen because Render's free plan cannot send email. The demo always uses a database called `kitroom-demo`, so it cannot erase real data. For real use, leave `DEMO_MODE` out and set `SMTP_URL`.

## API

All routes start with `/api`. Everything except `health`, `register`, `verify`, `login` and `logout` needs a session.

| Method and path | Who | Purpose |
| --- | --- | --- |
| POST `/auth/register`, then `/auth/verify` | Anyone | Send a code, then create the account or application |
| POST `/auth/login`, `/auth/logout` | Anyone | Accounts and sessions |
| GET `/auth/me` | Signed in | Current user |
| GET `/equipment?search&category&inStock&page&limit` | Signed in | Browse |
| POST `/equipment`, PATCH and DELETE `/equipment/:id` | Manager | Manage (DELETE archives) |
| GET `/loans?view&page&limit` | Signed in | Own loans; managers see all |
| GET `/loans/export?view` | Manager | Every loan in a view, as a CSV file |
| POST `/loans`, `/loans/:id/cancel` | Member | Request, cancel |
| POST `/loans/:id/issue`, `/reject`, `/return` | Manager | Handle a loan |
| GET `/people/applicants`, POST `/people/:id/approve`, `/decline` | Manager | Manager applications |
| GET `/activity?group&search&from&to&page` | Manager | Activity log |
| GET `/events` | Signed in | Stream of live updates |
| GET `/stats` | Manager | Numbers for the desk |
| GET `/health` | Anyone | Is the API and database up |

Every error has the same shape:

```json
{ "error": { "code": "OUT_OF_STOCK", "message": "Only 2 available right now" } }
```

## Testing

There are 79 server tests, which run against a real temporary MongoDB, and 34 client tests. They cover the main workflows, permissions, validation, live updates and simultaneous actions.

The first version of the concurrency test had a flaw: it still passed after the stock protection was removed on purpose, because the HTTP test client sent requests one after another. The tests now call the services at the same instant. Each protection (atomic stock update, status filter, putting stock back, unique index, and putting stock back in the waitlist) was then removed in turn to confirm that a test fails without it.

## Known limitations

- No password reset, no overdue reminders by email, and no page to edit your own details yet.
- The activity log is written just after the action, not in the same transaction, so a crash between the two could lose a line.
- The hold check runs in every server process. That is safe, but wasteful with many servers.
- Phone numbers are checked for format only, not confirmed with a code.
- A crash exactly between two writes can leave stock too low. `check-stock` reports it but does not repair it.
- Signing out clears the cookie but does not cancel a copied token, which stays valid for up to 7 days.
- The sign-in limit is kept in memory, so it resets on restart and is not shared between servers.
- Live updates reach only browsers connected to the same server. Running several servers would need something shared between them, such as Redis or MongoDB change streams.
- Units are counted, not tracked one by one, so it cannot say which bat was damaged.
- Managers cannot borrow with their manager account.

## AI development experience

The first version of this project was built with help from Claude. I then used **Code0 (CodeZero AI IDE)** in VS Code for the three tasks below. For each change I asked for a plan first, then for tests that fail, and only then for the code. I also used Claude to review Code0's plans and results.

### Tasks where I used Code0

| # | What I asked Code0 to do | How it helped | What I checked myself | Result |
| --- | --- | --- | --- | --- |
| 1 | Trace what happens when a manager clicks "Issue", from `DeskPage.jsx` to MongoDB and back, and explain what stops two managers from issuing the last unit | Named the file and function of every step ([picture](docs/code0/1_code0_trace.png)). It also pointed out a case the tests had missed | Read `takeStock` and `moveLoan` in `loanMoves.js` next to its answer | No code changed, but it led to task 2 |
| 2 | Fix that case: if loading the borrower's details failed just after a loan was saved, the units went back on the shelf while the member still had them | Found the same problem in the waitlist, then planned one small helper for both ([plan](docs/code0/2_code0_plan.png), [fix](docs/code0/3_code0_fix.png)) | Read the plan before allowing any edit, and had the two new tests run before the fix to see them fail | 2 tests failed before the fix, all 56 passed after it ([results](docs/code0/4_code0_test_results.png)) |
| 3 | Let a manager download a desk tab as a CSV file, safe against formula injection | Reused the filter and order of the list, so the file matches the screen, and wrote 14 tests ([results](docs/code0/5_code0_csv_results.png)) | Downloaded three tabs in the browser, compared them with the screen, then took an item back and found it in the new file | Works. The file also showed that the sample loans had wrong request dates, which I fixed by hand |

### What I learned from it

- **All tests passing does not mean there is no bug.** The bug in task 2 was in a path that no test covered.
- **If it is not certain that a loan was saved, the count should err on the low side.** A count that is too low hides a bat until someone corrects it. A count that is too high promises the same bat to two people.
- **Using the feature shows things tests do not.** The wrong sample dates were easy to miss in the app, but clear in the file.
