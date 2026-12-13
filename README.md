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

- **Node.js** 20.19+ or 22.12+ within those majors (CI uses 22; the test runner, vitest 3 with vite 7, does not run on Node 18). `package.json` `engines` states the same range (`^20.19.0 || ^22.12.0`); it is capped at major 22 so Vercel does not pick a newer Node major on its own.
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

## 📅 Panchang & calendar

The panchang is calculated locally (`src/lib/astro/`, pure modules with no React/Next imports)
for a civil date at a place: `GET /api/panchang?date=YYYY-MM-DD&lat=..&lng=..`. The time zone
comes from the coordinates, and all local times in the response are in that zone.

### Sunrise convention
- A panchang day runs from local sunrise to the next local sunrise. Tithi, nakshatra, yoga,
  karana and paksha are the values in force **at sunrise** (they used to be read at local noon).
- Sunrise and sunset are when the upper limb of the Sun touches the horizon, with standard
  refraction and the observer at sea level. This is the Swiss Ephemeris `rise_trans` default.
  It is not the "Hindu rising" variant (disc centre, no refraction), which is about 4 minutes
  later in Hyderabad. Our times agree with Swiss Ephemeris to about 5 s.
- The search starts at local midnight of the requested date. When the Sun does not rise that
  day (polar night or day), the values are read at 06:00 local time, `sunriseFallback` is `true`,
  and sunrise, sunset, the kalams and Abhijit are `--:--`.
- `vara` is the weekday of the requested civil date. It no longer depends on the server's clock.
- Rahu kalam, Yamagandam and Gulika are eighths of that day's sunrise-to-sunset span. Abhijit
  muhurtham is the 8th of the 15 daytime muhurtas: sunrise + 7/15 to 8/15 of the daytime. It is
  shown on every weekday.

### End times
- `tithiSegments`, `nakshatraSegments`, `yogaSegments` and `karanaSegments` list every element
  from sunrise until the first change at or after the next sunrise. Each entry is
  `{ index, name, endsAt (UTC ISO), endsAtLocal }`.
- `endsAtLocal` is `h:mm a`, with the date added when the end falls on another civil day, for
  example `8:46 AM, 10 Dec`. Seconds are dropped, not rounded.
- A single tithi segment means the tithi runs past the next sunrise (vriddhi). Three segments
  mean a tithi starts and ends between two sunrises (kshaya).
- End times come from a root search on the Moon/Sun angles (0.05-day steps, then bisection to
  0.5 s). They agree with Swiss Ephemeris to about 6 s.
- The PanchangCard shows each element as "<name> <time> వరకు" and then "తర్వాత <next name> ...".

### Amanta masa, adhika and kshaya
- Lunar months run from new moon to new moon (amanta). New moons come from astronomy-engine and
  are then refined by bisection on the Moon-Sun elongation.
- The month is named from the sidereal (Lahiri) sign of the Sun at the starting new moon: sign
  + 1, with 0 = Chaitra (Sun in Meena at the new moon gives Chaitra).
- **Adhika** (అధిక): no sankranti between the two new moons, so the Sun is in the same sign at
  both. The month after it has the same name and is shown as **నిజ** (nija). Examples: adhika
  Shravana 2023 and adhika Jyeshtha 2026.
- **Kshaya** (క్షయ): two sankrantis in one lunar month. The month takes the first name and absorbs
  the second, and is shown as e.g. `పుష్యం-మాఘం (క్షయ)` (January 1983). `kshayaMasa` names the
  absorbed month. Traditions differ on which of the two is called kshaya. Only the month
  boundaries and Sun signs come from the reference, and the label is a convention.
- A month's first civil day is the day of the first sunrise after the new moon, if Shukla
  Pratipada is still running at that sunrise. Otherwise it is the day before. Month boundaries
  therefore depend on the place.
- `teluguMasa` (సౌర మాసం) is a separate value: the Sun's sidereal sign at sunrise.

### Samvatsara at Ugadi
- The 60-year samvatsara changes at **Ugadi**, the first civil day of nija Chaitra. It does not
  change on 1 January. For example, Hyderabad 2026-03-18 is Phalguna, విశ్వావసు, and
  2026-03-19 (Ugadi) is Chaitra, పరాభవ.
- In years with an adhika Chaitra (1945, 1964, 2029, 2048, 2067, 2086), Ugadi is the start of the
  second (nija) Chaitra.
- The index is (lunar year - 1987) mod 60, with 0 = ప్రభవ (Prabhava).

### Reference data
The tests compare against Swiss Ephemeris 2.10.03 values (pyswisseph, Moshier ephemeris, Lahiri)
in `tests/fixtures/swisseph-reference.json`. The fixture is produced by `scripts/dev/gen_reference.py`,
which runs outside the repo. Swiss Ephemeris is not a dependency.

Astronomy-engine's Delta-T for 2026 is 75.3 s and Swiss Ephemeris uses 68.8 s. The Moon moves about
0.55"/s. Measured against Swiss Ephemeris 2.10.03 (Moshier, worst case per year over dense sweeps),
our sidereal Moon differs by up to about 3.5" from 1900 to 2020. In those years the two Delta-T values
are within about 3 s, so most of that residual comes from the different lunar models, not Delta-T.
From 2022 on the Delta-T gap grows (6.9 s in 2026, 8.7 s in 2030), and the difference reaches about
4.7" in 2026 and about 6" by 2029-2030. Element end times and new-moon instants shift by about 10 s at
most. This is far below the 1-minute display precision, so no displayed value changes.
astronomy-engine can take another Delta-T model (`SetDeltaTFunction`); this app does not install one.

### Time zones
Birth and panchang times are local wall-clock times at the given place. The IANA zone comes from the coordinates (tz-lookup), and the offset in force at that moment comes from the runtime's tz database (Intl), including historic and DST offsets. Wall times that fall in a DST transition are resolved the way Python's zoneinfo (fold=0) and Temporal's `'compatible'` mode do:
- **Gap** (clocks jump forward, the time does not exist): the time is read with the offset in force before the change, so it lands after the jump by the gap length. Example: New York 2024-03-10 02:30 = 07:30 UTC (03:30 EDT).
- **Overlap** (clocks fall back, the time happens twice): the earlier occurrence (the pre-change, usually daylight-saving offset) is used. Example: London 2005-10-30 01:30 = 00:30 UTC (01:30 BST).
Fixed offsets such as `+05:30` or `IST` never change. An unknown zone name falls back to Asia/Kolkata.

### Ayanamsa
Sidereal positions use the Lahiri (Chitrapaksha) ayanamsa as defined by Swiss Ephemeris `SE_SIDM_LAHIRI`: its value at JD 2435553.5 (1956-03-21) carried forward with the IAU 2006 precession. The ayanamsa agrees with Swiss Ephemeris to about 0.15" (1900-2100); the sidereal Sun to about 2" up to 2050, and the Moon as described under "Reference data" (Delta-T). The "Lahiri ayanamsa" value is the mean one (no nutation, like `swe_get_ayanamsa_ut`). True-of-date longitudes subtract the mean value plus nutation in longitude, as Swiss Ephemeris does. Rahu/Ketu "true" is the osculating lunar node (Swiss Ephemeris `TRUE_NODE`, about 1' agreement). The Swiss Ephemeris reference values in `tests/fixtures/` come from `scripts/dev/gen_reference.py`, run outside the repo. Swiss Ephemeris is not a dependency.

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

Each login attempt is counted per IP before the password is checked, so
parallel requests cannot slip past the limit. After 5 attempts from one IP
within 15 minutes, further logins (even with the right password) return 429 with
`Retry-After` until the window ends; a successful login clears the counter. The
counter is in memory per serverless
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
- [x] **Login throttling**: 5 attempts / 15 min per IP (counted before the password check, cleared on success), in memory per instance (see limits above)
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
