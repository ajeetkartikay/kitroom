# KitRoom

[![CI](https://github.com/ajeetkartikay/kitroom/actions/workflows/ci.yml/badge.svg)](https://github.com/ajeetkartikay/kitroom/actions/workflows/ci.yml)

KitRoom is a MERN app for lending out sports equipment at a college club. Members see what is on the shelf and request it. Managers issue it, take it back, and see what is late.

I lead SportTec, the sports club at IIIT Kottayam. A shared equipment room has to answer three questions at any moment: what is on the shelf, who has the rest, and when is it due back? KitRoom answers them, and makes sure the same bat is never promised to two people.

![The manager's desk](docs/screenshots/desk.png)

## Try it in two commands

You need Node.js 22.12 or newer. You do not need to install MongoDB or set anything up.

```bash
npm install
npm run demo
```

Open http://localhost:5173. The first run downloads a temporary MongoDB, so give it a minute. The data is reset each time.

| Role | Email | Password |
| --- | --- | --- |
| Manager | manager@kitroom.test | demo1234 |
| Member | asha@kitroom.test | demo1234 |

A good first walk-through: sign in as Asha and request a volleyball. Then open a private window, sign in as the manager, issue it, and take it back with one unit damaged.

## Features

**Members**
- Search and filter equipment, with live stock for each item
- Request a quantity for a number of days, within each item's limits
- Follow each loan from request to return, and cancel a request that has not been answered

**Managers**
- Issue or reject requests, oldest first
- Take equipment back and record damaged or lost units, which leave the inventory
- See what is out, what is overdue and what is borrowed most
- Add, edit and archive equipment

**Rules the server enforces**
- Stock can never go below zero, even when several managers act at once
- A member has at most one open request or loan per item
- A member with overdue equipment cannot request more
- The due date is counted from handover, not from the request

| Equipment | Request |
| --- | --- |
| ![Equipment list](docs/screenshots/equipment.png) | ![Request form](docs/screenshots/request.png) |
| **Inventory** | **Taking equipment back** |
| ![Inventory](docs/screenshots/inventory.png) | ![Return form](docs/screenshots/return.png) |

## Technologies

| Part | Used |
| --- | --- |
| Frontend | React 19, React Router, TanStack Query, Vite, plain CSS |
| Backend | Node.js, Express 5, Zod (validation), JSON Web Tokens, bcrypt |
| Database | MongoDB with Mongoose |
| Quality | Vitest, Supertest, mongodb-memory-server, ESLint, GitHub Actions |

## Architecture

```mermaid
flowchart LR
  UI[React pages] --> Q[TanStack Query] --> R[Express routes]
  R --> M[Auth, role and validation middleware] --> S[Services: business rules]
  S --> D[(MongoDB)]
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
  requested --> rejected: manager
  requested --> cancelled: member
  issued --> returned: manager takes back, stock goes up
```

### Decisions worth explaining

- **Taking stock is one atomic update.** Issuing runs `findOneAndUpdate({ available: { $gte: qty } }, { $inc: { available: -qty } })`. A separate read and write would let two managers both see "1 left" and both hand it out.
- **Each status change includes the old status in its filter.** If two people act on one loan, one succeeds and the other gets a clear 409.
- **No multi-document transactions.** They need a replica set, and a plain local MongoDB is not one. Instead, writes are ordered so that a crash between them leaves stock too low, never too high. `npm run check-stock` finds any mismatch.
- **Overdue is calculated, not stored.** There is no scheduled job, and the value cannot go stale.
- **Sessions use an httpOnly, SameSite=strict cookie.** Page scripts cannot read the token. The user is loaded on every request, so role changes apply at once.

## Setup with your own MongoDB

1. Install the packages: `npm install`
2. Copy `server/.env.example` to `server/.env`. Set `MONGODB_URI` (local or Atlas) and `JWT_SECRET`.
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

## API

All routes start with `/api`. Everything except `health`, `register`, `login` and `logout` needs a session.

| Method and path | Who | Purpose |
| --- | --- | --- |
| POST `/auth/register`, `/auth/login`, `/auth/logout` | Anyone | Accounts and sessions |
| GET `/auth/me` | Signed in | Current user |
| GET `/equipment?search&category&inStock&page&limit` | Signed in | Browse |
| POST `/equipment`, PATCH and DELETE `/equipment/:id` | Manager | Manage (DELETE archives) |
| GET `/loans?view&page&limit` | Signed in | Own loans; managers see all |
| POST `/loans`, `/loans/:id/cancel` | Member | Request, cancel |
| POST `/loans/:id/issue`, `/reject`, `/return` | Manager | Handle a loan |
| GET `/stats` | Manager | Numbers for the desk |
| GET `/health` | Anyone | Is the API and database up |

Every error has the same shape:

```json
{ "error": { "code": "OUT_OF_STOCK", "message": "Only 2 available right now" } }
```

## Testing

There are 33 server tests, which run against a real temporary MongoDB, and 8 client tests. They cover the main workflows, permissions, validation and simultaneous actions.

The first version of the concurrency test had a flaw: it still passed after the stock protection was removed on purpose, because the HTTP test client sent requests one after another. The tests now call the services at the same instant. Each protection (atomic stock update, status filter, putting stock back, unique index) was then removed in turn to confirm that a test fails without it.

## Known limitations

- No password reset or email reminders, because there is no email service.
- A crash exactly between two writes can leave stock too low. `check-stock` reports it but does not repair it.
- Signing out clears the cookie but does not cancel a copied token, which stays valid for up to 7 days.
- The sign-in limit is kept in memory, so it resets on restart and is not shared between servers.
- Units are counted, not tracked one by one, so it cannot say which bat was damaged.
- Managers cannot borrow with their manager account.

## AI development experience

<!-- TODO: fill this in from what you really did in Code0, then delete this comment. -->

The first version of this project was built with help from Claude. I then used **Code0 (CodeZero AI IDE)** in VS Code for the tasks below.

### Tasks where I used Code0

| # | What I asked Code0 to do | How it helped | What I checked myself | Result |
| --- | --- | --- | --- | --- |
| 1 | _TODO_ | _TODO_ | _TODO_ | _TODO_ |
| 2 | _TODO_ | _TODO_ | _TODO_ | _TODO_ |
| 3 | _TODO_ | _TODO_ | _TODO_ | _TODO_ |
| 4 | _TODO_ | _TODO_ | _TODO_ | _TODO_ |
