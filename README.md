# Zazzle Automation

A workspace for managing the Zazzle print-on-demand production workflow.

## Stack
- Next.js + TypeScript
- Tailwind CSS
- Supabase (Postgres + Storage)
- Node.js + Playwright worker (planned)

## Getting started
1. Install Node.js 20.9 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and add Supabase credentials.
4. Run `npm run dev`.

## Current milestone
Foundation dashboard scaffold. Supabase schema, storage buckets, design management, and browser worker will be added in later milestones.

## Security
Never commit secrets, session cookies, API keys, or Zazzle account credentials.
