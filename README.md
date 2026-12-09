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
  calculators `/api/panchang`, `/api/kundali`, `/api/matchmaking`,
  `/api/timezone` (no stored data; inputs validated with zod). To make a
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
