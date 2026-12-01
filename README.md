# Alumni Club Platform

Full-stack alumni platforma Fakulteta za informacione tehnologije (FIT), Univerzitet Mediteran. React + TypeScript frontend, Node.js + Express + Prisma backend, PostgreSQL baza.

## Tech Stack

### Frontend
- **React 18** sa TypeScript-om
- **Vite** build alat
- **Tailwind CSS** za stilizovanje
- **React Router** za navigaciju
- **FullCalendar** za pregled događaja

### Backend
- **Node.js** + **Express**
- **TypeScript**
- **Prisma ORM** + **PostgreSQL**
- **JWT** autentifikacija
- **bcrypt** heširanje lozinki
- **Nodemailer** (Gmail SMTP) za emailove
- **Zod** validacija ulaza

## Lokalni razvoj

### Zahtjevi
- Node.js v18 ili noviji
- PostgreSQL baza
- npm

### 1. Backend

```bash
cd backend
npm install
```

Kreiraj `backend/.env`:

```
DATABASE_URL="postgresql://postgres:<lozinka>@localhost:5432/alumni_club_dev?schema=public"
PORT=4000
NODE_ENV=development
JWT_SECRET="<jaka nasumična lozinka, min 32 karaktera>"
ALLOWED_ORIGINS=http://localhost:5173,https://alumni.fakultet.me
PRISMA_LOG_LEVEL=info
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=<gmail nalog>
SMTP_PASS=<app password>
FROM_EMAIL=<email pošiljaoca>
ENROLL_TO=<email za prijave>
CONTACT_INBOX_EMAIL=<email za upite>
```

Kreiraj bazu i pokreni server:

```bash
npx prisma generate
npx prisma db push
npm run dev
```

Backend radi na `http://localhost:4000`.

### 2. Frontend

Kreiraj `frontend/.env`:

```
VITE_API_URL=http://localhost:4000
VITE_TINYMCE_API_KEY=<key>
```

```bash
cd frontend
npm install
npm run dev
```

Frontend radi na `http://localhost:5173`.

### Oba odjednom (iz root foldera)

```bash
npm run dev
```

## Admin nalog

Nakon što baza radi, kreira se admin skriptom. Uredite kredencijale unutar
`backend/src/script/create-admin.ts`, pa:

```bash
cd backend
npx ts-node src/script/create-admin.ts
```

Lozinke: minimum 8 karaktera, moraju sadržavati slova i brojeve.

## Arhitektura

### Backend

```
backend/
├── prisma/            # Prisma shema i migracije
├── src/
│   ├── controllers/   # Request handleri (tanki, bez business logike)
│   ├── services/       # Business logika
│   ├── routes/         # Express rute
│   ├── middlewares/    # Autentifikacija i autorizacija
│   ├── config/         # Konfiguracija (env, mail)
│   ├── utils/          # Helperi (i18n, formatiranje, upload)
│   ├── types/          # Dijeljeni tipovi
│   ├── app.ts          # Express aplikacija
│   └── server.ts       # Ulazna tačka
├── uploads/            # Upload-ovani fajlovi (gitignored)
└── testing/            # Jest + Supertest testovi
```

### Frontend

```
frontend/
└── src/
    ├── pages/          # Stranice po rutama
    ├── components/     # Reusable UI komponente
    ├── services/       # API komunikacija (axios)
    ├── context/        AuthContext, LanguageContext
    ├── utils/          # Helperi (formatiranje datuma)
    └── App.tsx         # Definicije ruta
```

## Funkcionalnosti

- Autentifikacija sa JWT tokenima (rok 7 dana)
- Administratorski panel (korisnici, sadržaj, statistika)
- Imenik alumnista sa pretragom i filterima
- Blog sistem sa odobravanjem postova od strane admina
- Privatno dopisivanje između korisnika (inbox/sent)
- Diplomski radovi: ručni unos, CSV import, PDF/ZIP upload, preuzimanje
- Događaji sa RSVP podrškom (registracija, waitlist, kalendar .ics)
- Kontakt i enroll email workflow-ovi
- Višejezičnost: crnogorski (latinica) i engleski — poruke o greškama se
  prevode preko `Accept-Language` headera

## Internacionalizacija (i18n)

- Frontend: `LanguageContext` — jezik se čuva u `localStorage`
- Svi API pozivi šalju `Accept-Language` header
- Backend: `src/utils/i18n.ts` — rječnik poruka na `me` i `en`
- Datumi se uvijek formatiraju u `sr-Latn-ME` (latinica) preko
  `frontend/src/utils/formatDate.ts`

## Testiranje

```bash
cd backend
npm test
```

38 testova pokriva: login, teze (CRUD + CSV import), blog postove,
poruke, enroll prijave, kontakt i vidljivost profila.

Potrebni su pokrenut backend, baza i admin nalog
(`testing/helpers/auth.ts` sadrži kredencijale ili env varijable
`TEST_USER_USERNAME` / `TEST_USER_PASSWORD`).

## Deploy na fakultetski server

### Zahtjevi servera
- Node.js 18+
- PostgreSQL baza
- SMTP nalog za emailove
- Static file server (nginx/apache) za frontend build

### Koraci

```bash
# Backend
cd backend
npm install
npx prisma generate
npx prisma db push
npm run build
node dist/server.js        # ili preko PM2/systemd servisa

# Frontend
cd ../frontend
npm install
npm run build
# dist/ se servira preko nginx/apache
```

### CORS

CORS adrese se konfigurišu kroz `ALLOWED_ORIGINS` env varijablu u
`backend/.env` (zapare odvojene zarezom). Primjer:

```
ALLOWED_ORIGINS=https://alumni.fakultet.me,https://www.alumni.fakultet.me
```

Promjena ne zahtijeva izmjenu koda — dovoljno je urediti `.env` i restartovati server.

### Environment

Na serveru kreirati `.env` fajlove (backend i frontend) sa produkcionim
vrijednostima — isti format kao za lokalni razvoj, s tim da
`FRONTEND_URL` i `VITE_API_URL` pokazuju na produkcione URL-ove.

## Sigurnosne napomene

- `.env` fajlovi se nikad ne commit-uju (u `.gitignore`)
- Prisma migracije se ne uređuju ručno — uvijek prvo `schema.prisma`
- JWT secret mijenjati za svako okruženje
- Upload direktorijumi su gitignored
