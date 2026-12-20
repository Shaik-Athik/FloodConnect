# FloodConnect
Offline-first, multilingual (English, Hindi, Telugu) flood reporting and emergency coordination platform for East Godavari, Andhra Pradesh. Connects citizens, volunteers, rescue teams and district administrators.
# FloodConnect

**Flood monitoring, community reporting and emergency response coordination for East Godavari district, Andhra Pradesh, India.**

Floods are not only a rainfall problem. They are also an information problem. People in affected areas struggle to find shelters, safe routes and rescue help, and responders have no single place to see who needs help and coordinate. Existing warning systems send alerts but do not connect communities with rescue teams, volunteers and district authorities.

FloodConnect closes that gap with one platform that works even when the internet does not.

## What it does

- **Citizens** report flood incidents, request emergency rescue, track the status of their requests, and find nearby relief shelters and official helplines (112, 108, 101, 1077).
- **Volunteers** register, get admin approval, receive field tasks and update shelter status.
- **Rescue teams** see assigned rescues with protected contact details and coordinates, and update progress (En Route, On Site, Resolved).
- **District administrators** verify incidents, dispatch rescue teams, approve volunteers, publish alerts, manage shelters, and review analytics and an audit history.

### Key features

- **Role-based access.** Citizen, Volunteer, Rescue Team and Admin dashboards, enforced by Supabase Row Level Security. Admin and Rescue Team roles can never be self-selected.
- **Offline-first PWA.** Reports submitted without internet are saved on the device (IndexedDB) and sent automatically when the connection returns. The app never claims an offline report was sent.
- **Interactive maps.** Google Maps online, plus a self-hosted offline vector map of East Godavari that takes over when offline.
- **3D flood basin view** of the Godavari basin with an adjustable river stage.
- **Gemini AI assistant** (server-side only) that categorizes reports, suggests priority, finds possible duplicates, translates, and summarizes areas for admins. AI output is always labelled `ai_suggested`. It never verifies incidents, dispatches teams or invents river and weather readings.
- **Multilingual.** English, Hindi and Telugu.
- **Source labels on every record.** `citizen_submitted`, `admin_verified`, `official_government`, `ai_suggested`.
- **Historical records.** Past flood events, river gauge readings and rainfall from official sources (CWC, APSAC/NRSC, IMD), each stored with its source. These are historical, not live data.
- **Animated interface** that respects reduced-motion settings and has a Motion On/Off toggle.

## Data and honesty notes

- Records marked `SIMULATED DEMO DATA` or `is_demo = true` are for demonstration only and do not represent a real emergency.
- The app does not show fabricated live flood information as official data. When no live official feed is connected, it says so.
- Map markers represent individual reports, not official flood boundaries.
- AI guidance is advisory and never replaces the District Control Room.

## Tech stack

React, TypeScript, Vite, Tailwind CSS, Motion (Framer Motion), Leaflet and Google Maps, Three.js, Recharts, i18next, Node/Express server, Supabase (PostgreSQL, Auth, RLS), Google Gemini API, Workbox service worker.

## Getting started

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and fill in the values (see below).
3. Run the database script `supabase/schema.sql` in the Supabase SQL Editor.
4. Start the app: `npm run dev`

### Environment variables

| Name | Purpose |
|---|---|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase public (publishable) key |
| `GEMINI_API_KEY` | Gemini key, read by the server only |
| `VITE_DEMO_MODE` | `true` runs on local simulated data without Supabase |

Never commit real keys. Never use a Supabase `service_role` key in the app.

### Creating the first admin

Sign up in the app, then run in the Supabase SQL Editor (replace the email):

    update public.profiles set role = 'admin' where lower(email) = 'you@example.com';

## Test accounts

[Add jury test accounts here, with strong passwords created only for judging.]

## Project status

[Fill in honestly, for example: the complete report-to-resolution flow works; Live Voice is experimental; official live river data is not connected; shelters and teams are demonstration records until official data is loaded.]

## Data sources

Central Water Commission (Godavari flood bulletins), APSAC / NRSC (flood inundation layers), India Meteorological Department (rainfall statistics).

## Team

##Beyond Barriers
Shaik Athik
S V V S D P Mahalakshmi Sujatha
Ananthapalli Tejaswi
Shaik Abdul Rajak
