# Telugu Astrology Web App - Complete Project Guide

## 📋 Project Overview

A free, open-architecture **Telugu astrology web application** featuring daily Panchang, Kundali generation, matchmaking, and PDF downloads. Built with Next.js, deployed on Vercel, with Vercel Blob for storing generated PDFs, and packaged for Android via PWABuilder.

**Target Users**: Telugu-speaking astrology enthusiasts in India and diaspora  
**Monetization**: Ad-supported or freemium (premium Matchmaking reports)  
**Go-to-Market**: Web (Vercel) + Android (Google Play Store)

---

## 🏗️ Architecture Overview

### Tech Stack

```
┌─────────────────────────────────────────────────────────┐
│                  FRONTEND LAYER                         │
│  Next.js 15 (React) + Tailwind CSS + PWA + TypeScript   │
│  Deployed: Vercel (Global CDN)                          │
└────────────────┬────────────────────────────────────────┘
                 │
    ┌────────────┼─────────────────┐
    │            │                 │
┌───▼─────┐ ┌────▼─────────┐ ┌─────▼──────┐
│ Vercel  │ │ astronomy-   │ │ html2canvas│
│  Blob   │ │ engine (local│ │  + jsPDF   │
│ (PDFs)  │ │ Vedic math)  │ │ (PDF gen)  │
└─────────┘ └──────────────┘ └────────────┘
    │
┌───▼─────────────┐
│  PWABuilder     │
│  (Android APK)  │
└─────────────────┘
```

### Free Resource Breakdown

| Service | Free Tier | Limit | Purpose |
|---------|-----------|-------|---------|
| Vercel | 100 GB bandwidth/mo | Deploy Next.js app + serverless functions | Web hosting & API |
| Vercel Blob | 1 GB storage (Hobby) | Object storage with public URLs | Store generated Kundali / Matchmaking PDFs |
| astronomy-engine | Open source | Unlimited | Local Panchang, Kundali, Matchmaking calculations |
| jsPDF + html2canvas | Open source | Unlimited | Generate PDFs client-side |
| PWABuilder | Free tool | Unlimited | Convert web URL to Android APK |
| GitHub | Public repo | Unlimited | Version control + GitHub Actions (free CI/CD) |

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18+ (or 20 LTS)
- **npm** or **yarn**
- **Git** for version control
- **Vercel account** with a Blob store (free tier — provides `BLOB_READ_WRITE_TOKEN`)
- The four auth variables described in [Authentication](#-authentication)

### Installation

```bash
# Install dependencies
npm install

# Copy environment template
cp .env.example .env.local

# Edit .env.local: set AUTH_SECRET, AUTH_EMAIL, AUTH_PASSWORD_HASH
# (see Authentication below) and BLOB_READ_WRITE_TOKEN.
# Then run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📁 Project Structure

```
telugu-astrology-app/
├── public/
│   ├── manifest.json              # PWA manifest
│   ├── serviceWorker.js           # Service worker
│   └── icons/                     # App icons
│
├── src/
│   ├── app/                       # Next.js App Router (pages + api/ routes)
│   ├── middleware.ts              # Session gate for /dashboard and /api/drive
│   ├── components/                # React components
│   ├── hooks/                     # Custom React hooks
│   ├── lib/                       # Astronomy, auth/, validation/, blob storage
│   ├── context/                   # React contexts
│   └── types/                     # TypeScript types
│
├── tests/                         # Vitest tests
├── scripts/dev/                   # Dev-only scripts (auth:hash, Lagnam check)
├── .env.local                     # Secrets (not committed)
├── .env.example                   # Template (placeholders only)
├── next.config.mjs                # Next.js config
├── package.json
├── tsconfig.json
└── tailwind.config.js
```

---

## 🪐 Vimshottari dasha

The Kundali page shows a Vimshottari dasha timeline (వింశోత్తరి దశ) under the
chart, and the same data is available from the API. The calculation lives in
the pure module `src/lib/dasha.ts` (no imports; unit-tested in
`src/lib/dasha.test.ts`).

### Method

- Input: the sidereal (Lahiri) Moon longitude at birth and the UTC birth
  instant. This is the usual longitude (proportional) method.
- The zodiac has 27 nakshatras of 13°20′. The birth nakshatra is
  `floor(moon × 27 / 360)` and its lord comes from the sequence Ketu 7,
  Venus 20, Sun 6, Moon 10, Mars 7, Rahu 18, Jupiter 16, Saturn 19,
  Mercury 17 (120 years in total).
- Balance at birth (జన్మ దశా శేషం) = the part of the nakshatra the Moon has
  not yet crossed × the lord's years. It is shown as years / months / days
  using the traditional 12 × 30-day convention, whatever year length is
  selected.
- The birth mahadasha's nominal start is before birth (birth minus the part
  already elapsed). Periods are not clipped: antardashas and
  pratyantardashas that ended before birth are kept and flagged
  `beforeBirth` (shown muted, "జననానికి ముందు / before birth"), so the
  sub-periods still add up to their mahadasha. Exactly 9 mahadashas are
  produced (120 dasha-years from the nominal start, at least 100 years after
  birth).
- Antardasha = MD years × AD years / 120, starting with the MD lord;
  pratyantardashas split each antardasha the same way.
- Boundary rule: every boundary is computed directly from the nominal start
  as a whole number of 1/14400-year ticks, never by adding durations in a
  chain. Neighbouring periods therefore meet to the millisecond, and the
  dates are the same whether 1, 2 or 3 levels are requested.

### Year length

| Option | Days per dasha-year | Meaning |
|---|---|---|
| `julian` (default) | 365.25 | Common software default (JHora/AstroSage-style day counts) |
| `gregorian` | 365.2425 | Mean Gregorian civil year |
| `sidereal` | 365.256363004 | Sidereal year |
| `savana` | 360 | Savana year (12 × 30 days) used by some traditional texts |

On the Kundali page the selector recomputes in the browser (no new request).
The selector is not included in the PDF; the chosen year length is printed as
a line of text, so the PDF always says which one was used.

### API

`POST /api/kundali` accepts two optional fields, `dashaYearLength` (one of the
options above) and `dashaLevels` (`1`, `2` or `3`; default `2`). The response
now also contains `birthUtc` and `dasha`.

`POST /api/dasha` is a public calculator (no login, like the other
calculators):

```bash
curl -X POST http://localhost:3000/api/dasha \
  -H 'content-type: application/json' \
  -d '{"moonLongitude":137.817311,"birthUtc":"1979-08-23T18:23:18Z","yearLength":"julian","levels":1}'
```

```json
{
  "success": true,
  "data": {
    "method": "vimshottari-moon-longitude",
    "input": { "moonLongitude": 137.817311, "birthUtc": "1979-08-23T18:23:18.000Z", "yearLength": "julian", "levels": 1 },
    "yearLengthDays": 365.25,
    "birthNakshatraIndex": 10,
    "birthNakshatraLord": "Venus",
    "elapsedFraction": 0.33629832499999956,
    "balanceAtBirth": { "lord": "Venus", "years": 13.274033500000009, "days": 4848.340735875003, "ymd": { "years": 13, "months": 3, "days": 9 } },
    "nominalStart": "1972-12-01T02:33:57.580Z",
    "end": "2092-12-01T02:33:57.580Z",
    "mahadashas": [
      { "lord": "Venus", "start": "1972-12-01T02:33:57.580Z", "end": "1992-12-01T02:33:57.580Z", "durationDays": 7305, "beforeBirth": false, "containsBirth": true, "years": 20 }
    ]
  }
}
```

(`mahadashas` is shortened to the first entry here; the real response has 9.)
`yearLength` defaults to `julian` and `levels` to `2` (MD + AD, about 13 KB).
`levels: 3` adds the 729 pratyantardashas (about 110 KB). All dates are ISO
UTC strings; `end` is exclusive. Invalid input gives
`400 {"success":false,"error":"Invalid <field>: <message>"}`, e.g.
`Invalid yearLength: ...` or `Invalid JSON body`.

### Known difference from AstroSage

For the example above (Delhi, 23 Aug 1979 23:53:18 IST) our mahadasha ends are
about 3-4 days earlier than AstroSage's printed dates (2.9-3.7 days for
mahadashas, up to 4.3 days for antardashas). Two reasons:

1. AstroSage's Moon is 16.3″ smaller than the Swiss Ephemeris Lahiri value
   used here. That changes the balance at birth by about 2.5 days (with
   AstroSage's Moon our method gives their 13 Y 3 M 11 D exactly).
2. AstroSage adds years / months / days on the civil calendar, while this app
   uses fixed-length dasha years. That accounts for the remaining ~1.2 days.

Neither is a bug; it is a convention difference. The app's own Moon may also
differ from Swiss Ephemeris by a few arc-seconds, which moves the dates by
roughly 0.15 day per arc-second for a Venus balance (less for lords with shorter periods).

## 🧪 Development checks

Run these from the repository root (all offline, no secrets needed):

```bash
npm run lint       # next lint over src/ and tests/
npm run typecheck  # tsc --noEmit
npm test           # vitest run
npm run build      # next build
```

The GitHub Actions workflow `.github/workflows/ci.yml` runs the same four
commands (after `npm ci`) on every push and pull request, on Node 22.

---

## 🔑 Authentication

The app has one owner account. Credentials live only in server environment
variables; the browser never sees them. A successful login sets a signed,
`HttpOnly`, `SameSite=Lax` cookie (`ta_session`, `Secure` in production) that
lasts 7 days. Middleware and every protected route handler verify it.

### Environment variables

| Variable | Meaning | How to generate |
|---|---|---|
| `AUTH_SECRET` | Signs session cookies. At least 32 characters. | `openssl rand -base64 48` or `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `AUTH_EMAIL` | The owner's login email (case and surrounding spaces are ignored). | Your email address |
| `AUTH_PASSWORD_HASH` | scrypt hash of the owner's password. Preferred. | `npm run -s auth:hash` (prompts with hidden input, or reads stdin; never pass the password as an argument) |
| `AUTH_PASSWORD` | Plaintext fallback. Ignored when `AUTH_PASSWORD_HASH` is set. | Only if you cannot use the hash |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob token for saved PDFs. | Provisioned by the Blob store |

Set them yourself in Vercel: **Project Settings → Environment Variables**, for
**Production** and **Preview**, then **redeploy** (env changes apply only to new
deployments). For local development put them in `.env.local`.

The earlier versions of this app had a hardcoded credential in the client code.
It is still in Git history, so treat it as compromised: choose a new password,
and change it anywhere else it was reused.

### When the variables are missing

The build does not need them. At runtime the app fails closed: the login page
shows "Login is not configured on this server" (in Telugu and English),
`POST /api/auth/login` returns 503 `Authentication is not configured`,
dashboard pages redirect to `/login`, and `/api/drive/*` returns 503. Without
`BLOB_READ_WRITE_TOKEN`, the drive routes return 503 `Storage is not configured`
after the login check.

### Sessions and logout

- Rotating `AUTH_SECRET` (and redeploying) logs out every session.
- Logout clears the cookie in that browser only. A copied cookie stays valid
  until it expires (7 days) unless `AUTH_SECRET` is rotated.

### Login throttling (limits)

After 5 failed logins from one IP within 15 minutes, login returns 429 with
`Retry-After` until the window ends. The counter is in memory per serverless
instance: it resets on cold start, is not shared between instances, and can be
bypassed by rotating IPs. The real defence is a strong password and the scrypt
hash cost.

### Public and private routes

- Private (login required): all `/dashboard/*` pages and `/api/drive/*`
  (upload, list, delete saved PDFs).
- Public: `/login`, `/signup` (static notice), `/api/auth/*`, and the stateless
  calculators `/api/panchang`, `/api/kundali`, `/api/dasha`,
  `/api/matchmaking`, `/api/timezone` (no stored data; inputs validated with
  zod). To make a
  calculator private, add its prefix to `PROTECTED_API_PREFIXES` and to the
  `matcher` in `src/middleware.ts`.
- `/` redirects to the dashboard or to the login page.

### Saved PDFs (Vercel Blob): residual risks

- Blobs are **public**: anyone who has a PDF's URL can read it. New uploads get
  an unguessable name (`pdfs/<name>__<32 hex>.pdf`), so URLs cannot be guessed
  from a person's name.
- PDFs saved before this change keep their guessable names. Delete and re-save
  them if that matters; there is no automatic migration.
- After deleting a legacy PDF, the CDN may keep serving it for up to 30 days
  (new uploads use a 60-second cache).
- A private store behind an authenticated proxy route would remove these risks;
  it is not implemented.

---

## 🔐 Security Checklist

- [x] **Secrets**: Store tokens in `.env.local` / Vercel env vars (never in code)
- [x] **HTTPS**: Vercel auto-enables SSL
- [x] **Authentication**: Server-side login, signed `HttpOnly` session cookie, middleware + route checks
- [x] **Input Validation**: zod schemas on every `/api` route; PDF uploads checked for type, magic bytes and size
- [x] **Login throttling**: 5 failures / 15 min per IP, in memory per instance (see limits above)
- [ ] **Rate Limiting**: Calculator APIs are not rate limited
- [ ] **GDPR**: Implement data deletion & privacy policy

---

## 🚀 Deployment

### Deploy to Vercel

```bash
npm install -g vercel
vercel deploy
```

Or connect GitHub repo directly in Vercel dashboard.

### Convert to Android App

1. Ensure PWA is live on Vercel
2. Go to [PWABuilder.com](https://www.pwabuilder.com)
3. Enter your URL
4. Download the Android `.aab`
5. Upload to Google Play Console

---

## 📜 License

MIT License - feel free to use, modify, and distribute.

---

**Happy coding! అభినందనలు (Abhinnandanalu - Congratulations)! 🚀**
