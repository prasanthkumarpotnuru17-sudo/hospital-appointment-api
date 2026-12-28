# Hospital Appointment API

A TypeScript REST API for managing patients, doctors, and hospital appointments. It uses Prisma ORM 7.10.0 with PostgreSQL and the PrismaPg driver adapter.

## Technology

- Node.js 20.19 or later
- TypeScript
- Prisma ORM 7.10.0
- PostgreSQL
- `@prisma/adapter-pg`
- Node.js built-in HTTP server

## Setup

1. Install dependencies:

   ```sh
   npm install
   ```

2. Create a PostgreSQL database named `hospital_api` and ensure its `patients`, `doctors`, and `appointments` tables match `prisma/schema.prisma`.

3. Create a local `.env` file with your own connection string:

   ```dotenv
   DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/hospital_api?schema=public"
   ```

   Replace `USER` and `PASSWORD` with your local PostgreSQL credentials. Do not commit `.env`; it is excluded by `.gitignore`.

4. Generate Prisma Client:

   ```sh
   npx prisma generate
   ```

The project has already introspected and cleaned its schema. If you need to introspect a different database, back up your schema first because `npx prisma db pull` can rewrite `prisma/schema.prisma`.

## Seed and verify

Seed sample doctors, patients, and appointments:

```sh
npx prisma db seed
```

The seed uses stable unique emails and avoids creating duplicate sample appointments when rerun.

Run the TypeScript check and CRUD integration script:

```sh
npx tsc --noEmit
npx tsx src/test.ts
```

The integration script creates uniquely named test records and deletes them after the checks.

## Run the API

Start the local server:

```sh
npx tsx src/server.ts
```

The server listens on `http://127.0.0.1:3000` by default. Set `PORT` to use a different port.

### Routes

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/patients` | Create a patient |
| `GET` | `/api/patients` | List patients |
| `GET` | `/api/patients/:id` | Get a patient |
| `PATCH` | `/api/patients/:id` | Update a patient |
| `DELETE` | `/api/patients/:id` | Delete a patient |
| `POST` | `/api/doctors` | Create a doctor |
| `GET` | `/api/doctors` | List doctors |
| `GET` | `/api/doctors/:id` | Get a doctor |
| `POST` | `/api/appointments` | Book an appointment |
| `GET` | `/api/appointments` | List appointments |
| `GET` | `/api/appointments/:id` | Get an appointment with patient and doctor details |
| `PATCH` | `/api/appointments/:id/status` | Update appointment status |
| `POST` | `/api/appointments/:id/cancel` | Cancel an appointment |

Appointment bookings require a future appointment date and existing patient and doctor records. Request bodies are validated, and database errors are returned with suitable HTTP status codes.

## Security notes

- Keep database credentials in the local `.env` file; never commit them.
- `.gitignore` excludes `.env`, `node_modules/`, generated Prisma Client output, build output, and local workspace tooling.
- The API binds to `127.0.0.1` by default.
