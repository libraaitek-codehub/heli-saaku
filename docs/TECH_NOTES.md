# What similar projects built, and what we take from them

Research notes · 27 Nov 2026 · Heli Saaku

**What I did:** searched GitHub, picked the projects closest to Heli Saaku, and cloned 6 of them into a scratch folder to read their code. I didn't install or run any of it. Below is a plain explanation of how each one works, what's good, what's weak, and what we'll use.

**One rule first:** the hackathon wants code **we write during the hackathon**. So we **don't copy their code**. We take three kinds of things:
1. **API facts:** the exact way to call Sarvam and Wispr Flow, proven by working code.
2. **Design patterns:** good ideas we write ourselves.
3. **Open data:** with credit, where the licence allows.

---

## Contents
1. [Quick comparison](#1-quick-comparison)
2. [Saathi: Hindi voice agent for government services](#2-saathi)
3. [JanSamadhan (ps-crm): Delhi civic grievance platform](#3-jansamadhan-ps-crm)
4. [CIVIX-PULSE: AI triage via Telegram](#4-civix-pulse)
5. [SANKALP AI (IndiaInnovates): complaint workflow with no-key fallback](#5-sankalp-ai-indiainnovates)
6. [CivicPulse: ward-officer analytics on real BBMP data](#6-civicpulse)
7. [Wispr Flow API clients (corsair, coredevices)](#7-wispr-flow-api-clients)
8. [Data repos (Sahaaya dataset, ward maps, Pothole Reporter)](#8-data-repos)
9. [How the voice APIs work, explained simply](#9-how-the-voice-apis-work)
10. [What we'll do differently, and why we'll stand out](#10-what-we-do-differently)
11. [Our technology choices for the prototype](#11-our-technology-choices)
12. [Still to do before or while building](#12-still-to-do)

---

## 1. Quick comparison

| Project | Built with | How citizens give input | Voice? | Indian languages | Works without keys? | Closest feature to ours |
|---|---|---|---|---|---|---|
| **Saathi** | Next.js 14, TypeScript, Sarvam, OpenAI GPT-4o, Supabase | Tap mic, speak | ✅ Real (Sarvam STT + TTS) | Hindi, Hinglish | ❌ | Voice in → voice out, the same loop as ours |
| **JanSamadhan** | Next.js 15, Supabase + PostGIS, FastAPI, Gemini, WhatsApp Cloud API | Chatbot, form, WhatsApp | ⚠️ Voice to text via Sarvam, as an extra | Several, through Sarvam | ❌ | SLA deadlines, escalation, closure confirmation |
| **CIVIX-PULSE** | Python FastAPI, Telegram bot, Groq Whisper, Llama vision, Supabase | Telegram text, photo, voice note | ⚠️ One voice note, no conversation | Mostly English | ❌ | Merging duplicates, urgency scoring |
| **SANKALP AI** | Express + Socket.IO, Next.js, Expo mobile, Gemini, optional Redis/Postgres | Text | ❌ | Hinglish keywords | ✅ Fallback classifier | Works with no keys, SLA timers, a mobile app |
| **CivicPulse** | Python, pandas / NVIDIA cuDF, Streamlit, Gemini | (none: officer analytics) | ❌ | — | ✅ Template fallback | Severity per Sahaaya category, real BBMP data |
| **Heli Saaku (us)** | Node, plain web app, Sarvam / Wispr / browser voice | **A full spoken conversation** | ✅ **The whole flow** | Kannada, Hindi, Tamil, English, code-mixed | ✅ **Must** | — |

**Key point:** none of them has a **back-and-forth spoken conversation** that asks only for what's missing, checks the location aloud and reads the complaint back. Saathi comes closest, but it handles bill lookups, not complaints.

---

## 2. Saathi
**Repo:** [ppraveen2023/saathi](https://github.com/ppraveen2023/saathi) · **What it is:** a Hindi voice agent that helps people use government services, such as checking an electricity bill.

### How it works
```
Tap mic → browser records (MediaRecorder, webm)
       → POST /api/transcribe → Sarvam speech-to-text (saaras:v3, mode "codemix", hi-IN)
       → GPT-4o reads the text, pulls out intent + account number (JSON)
       → "call layer" fetches the answer (faked in this version)
       → GPT-4o writes a friendly Hindi reply
       → Sarvam text-to-speech (bulbul:v3) → plays in the browser
       → everything saved to Supabase
```

### Technology
- **Frontend + backend:** one Next.js 14 app (React, TypeScript, Tailwind). The API routes run on the server.
- **Recording:** the browser's built-in `MediaRecorder` and `getUserMedia({audio:true})`, saved as `audio/webm`.
- **Speech-to-text:** a server route forwards the audio to Sarvam, so the **API key never reaches the browser**.
- **Understanding:** OpenAI GPT-4o in JSON mode.
- **Speech:** Sarvam Bulbul v3 TTS, WAV at 24 kHz, `pace 0.9` (slightly slower, easier to follow).
- **Database:** Supabase (hosted Postgres).

### Good
- Clean **voice in → voice out** loop, the same shape as ours.
- **`MOCKED.md`** tells reviewers exactly what's real and what's faked. Judges appreciate that honesty.
- `mode: "codemix"` handles mixed Hindi-English speech.

### Weak
- **Crashes with an error if the Sarvam key is missing.** That would fail our hackathon rule.
- One question, one answer. No multi-step conversation and no confirmation.
- Needs 3 paid services (Sarvam, OpenAI, Supabase).

### What we take
- The exact Sarvam STT and TTS calls (section 9).
- The pattern of keeping keys on the server: the browser → our server → Sarvam.
- A **`REAL_VS_SIMULATED.md`** file in our repo.
- `pace 0.9` for elderly users.

---

## 3. JanSamadhan (ps-crm)
**Repo:** [MrPanda009/ps-crm](https://github.com/MrPanda009/ps-crm) · **What it is:** a large civic grievance platform for Delhi, with 4 portals (citizen, authority, worker, admin). A hackathon entry from March 2026, updated in April.

### How it works
```
Citizen → Gemini "Seva" chatbot  OR  manual form  OR  WhatsApp bot
        → location pin + DIGIPIN (India Post's digital address code)
        → ticket created in Supabase (Postgres + PostGIS for maps)
        → routed to a department (42+ categories, 9 Delhi zones)
        → authority assigns a field worker → worker uploads proof
        → WhatsApp asks the citizen to confirm the closure
        → SLA timer: if the deadline passes, status → "escalated"
```

### Technology
- **Monorepo** (pnpm workspaces): `apps/web` (Next.js 15), `apps/api`, `ai-service` (Python FastAPI).
- **Database:** Supabase with **PostGIS**, the map extension for "find complaints near this point".
- **AI:** Gemini (free tier) for the chatbot and classification.
- **Voice:** `/api/stt`, a server proxy to **Sarvam Saaras v3**. The language comes from the UI in an `X-Language` header.
- **WhatsApp:** Meta WhatsApp Cloud API with a webhook (`/whatsapp/webhook`), menu-driven reporting, photo-first intake, location capture and status lookup.
- **SLA engine:** 4 severity levels. Critical (sewage overflow, live wire) = 4 hours, high = 48 hours, medium (pothole, streetlight) = 7 days, low = 14 days. A database function `check_sla_breaches()` runs on a timer and escalates late complaints.
- **Community upvotes:** 10+ upvotes raise severity by one level. 15+ flag a possible duplicate.
- **Hosting:** Google Cloud Build (`cloudbuild.yaml`), Docker Compose with 3 services.

### Good
- **The most complete grievance workflow** of all the repos. The SLA levels and the state machine are well thought out.
- A useful Sarvam detail: the browser records `audio/webm;codecs=opus`, but **Sarvam rejects the `;codecs=opus` part**, so they strip it before sending. That will save us an hour of debugging.
- WhatsApp **closure confirmation**, the same idea as our "Was it fixed?".

### Weak
- **Its Docker Compose uses `env_file: .env`, so `docker compose up` fails if `.env` is missing.** That breaks our hackathon rule. We must avoid this.
- Voice is a side feature. The main path is typing to a chatbot or filling a form.
- Very large (3 services, many env variables). Hard for a judge to run.

### What we take
- **SLA by severity:** critical 4 h, high 48 h, medium 7 days, low 14 days, mapped onto Sahaaya categories (see GOV_FIELDS.md).
- The **"strip the codec from the MIME type"** fix for Sarvam.
- The idea of **"never lower severity"** once it has been raised.
- The **lesson:** our compose file must start with no `.env` at all.

---

## 4. CIVIX-PULSE
**Repo:** [VisionStack-404/CIVIX-PULSE](https://github.com/VisionStack-404/CIVIX-PULSE) · **What it is:** a system where citizens report through a **Telegram bot** (text, photo or voice note), and AI checks, groups and dispatches the report.

### How it works
```
Telegram message (text / photo / voice note)
  → voice: Groq Whisper-large-v3 transcribes
  → photo: Llama 4 Scout (vision) checks it's a real civic issue (filters spam/fakes)
  → 3-layer duplicate check:
       1. distance (haversine formula), within 300 m
       2. meaning: sentence embeddings (all-MiniLM-L6) + cosine similarity
       3. photo: perceptual hash (pHash) matches the same scene from another angle
  → risk matrix: safety risk × damage × community impact → CRITICAL flag
  → dispatch to a worker; the worker's after-photo is checked by AI before closing
```

### Technology
- **Python, FastAPI** server, `httpx` for API calls, Supabase database.
- **Groq** (a fast cloud for open models) for Whisper speech-to-text and Llama vision.
- `sentence-transformers` (a small text-meaning model, run locally) and `imagehash` (photo fingerprints).
- **Haversine:** the standard formula for distance between two GPS points on Earth.

### Good
- **Duplicate merging in layers** is the right idea. Check distance first (cheap), then meaning, then photo.
- **The worker's after-photo is checked before closing**, which matches Sahaaya's "Staff Recent Added Image".
- The urgency score is a fixed formula, not an AI guess, so it's explainable.

### Weak
- Needs Telegram, Groq, Supabase and big ML models. Heavy, and nothing works without keys.
- A voice note is a single message. It never asks follow-up questions.
- 300 m is too wide for a pothole; we use 50 m.

### What we take
- **The haversine distance check** for our 50 m merge (we write it ourselves; it's a 6-line formula).
- **Duplicate check in layers:** same category + within 50 m. Later we can add text similarity.
- **"Proof before close":** the officer's after-photo plus the citizen's spoken confirmation.

---

## 5. SANKALP AI (IndiaInnovates)
**Repo:** [dakshverma-dev/IndiaInnovates](https://github.com/dakshverma-dev/IndiaInnovates) · **What it is:** a complaint workflow prototype covering intake → classification → ward and officer assignment → escalation, with a web app and a mobile app.

### How it works
```
Complaint text → Gemini classifies it (if GEMINI_API_KEY is set)
              → else a LOCAL KEYWORD CLASSIFIER (no key needed)
              → ticket + ward/officer assignment + audit log
              → live update to the dashboard (Socket.IO)
              → SLA job scheduled: Redis queue (Bull) if available, else a plain timer
```

### Technology
- **Backend:** Express + TypeScript + **Socket.IO** (pushes live updates to dashboards).
- **Web:** Next.js + Tailwind. **Mobile:** **Expo (React Native)**, the same stack we plan for the finale app.
- **Storage:** in memory by default, PostgreSQL if configured.
- **Jobs:** Bull + Redis if configured, else `setTimeout`.
- **No-key classifier:** checks for Hinglish words such as *nali/naali* (drain), *kachra* (garbage), *sadak/gaddha* (road/pothole), *batti/andhera* (light/darkness), *paani/phoot* (water/burst), *bijli/current/wire/shock* (electricity → highest priority, 8 h SLA), *aag/gas* (fire/gas).
- **Demo mode:** `DEMO_SLA=true` shrinks SLAs to 30 seconds to 3 minutes, so you can **see escalation happen live in a demo**.

### Good
- **Every paid service has a free fallback.** That is exactly the hackathon rule.
- A **demo SLA switch** is perfect for a 3-minute video.
- The Expo app proves the same backend can serve mobile.

### Weak
- Text only, no voice.
- Delhi words and departments; nothing in Kannada or Tamil.

### What we take
- **The fallback pattern everywhere:** an AI key → else rules. Redis → else memory. Database → else a JSON file.
- **A keyword classifier written fresh for Bengaluru** in Kannada, Hindi, Tamil and English: *gundi* (pothole), *kasa* (garbage), *deepa/light* (streetlight), *neeru* (water), *charandi* (drain), *mara* (tree), *nayi* (dog), plus Hindi and Tamil equivalents. The hazard words (*current wire, shock, gas, manhole open*) jump straight to URGENT.
- **A `DEMO_FAST_SLA` switch** so the video can show "overdue → escalated" in seconds.
- **Live dashboard updates** (we'll use simple Server-Sent Events, which need no library).

---

## 6. CivicPulse
**Repo:** [reply2vikas/civicpulse](https://github.com/reply2vikas/civicpulse) · **What it is:** a tool for a **BBMP ward officer**, ranking which ward × problem type to fix first, using **real BBMP complaint data** (126,974 complaints from H1 2025).

### How it works
```
OpenCity BBMP CSVs → clean → Parquet file
  → severity 1–5 per Sahaaya category (+ bump for "dog bite", "dengue", "water stagnation"…)
  → priority = severity² × log(volume) × backlog × recency
  → ranked hotspot list + charts (Streamlit) + a Gemini-written plan (template if no key)
  → NVIDIA cuDF runs the same maths on a GPU, 27–62× faster
```

### Technology
- Python, pandas, NVIDIA RAPIDS cuDF (GPU dataframes), Streamlit dashboard, Gemini.

### Good
- **A severity map for Sahaaya's real category names**, already thought through.
- A transparent priority formula, explainable to officers and judges.
- Works with no key (template text instead of Gemini).

### Weak
- Analytics only. Citizens never use it.

### What we take
- **The idea of a severity score per Sahaaya category** for our "urgent first" sort (our own numbers, from our own data analysis).
- **Volume on a log scale** so that 50 garbage reports don't bury 1 live wire.

---

## 7. Wispr Flow API clients
**Repos:** [corsairdev/corsair](https://github.com/corsairdev/corsair) (TypeScript), [coredevices/mobileapp](https://github.com/coredevices/mobileapp) (Kotlin), [fastrepl/anarlog](https://github.com/fastrepl/anarlog) (Rust)

These are real apps that call the Wispr Flow API. They confirm the official docs:
- **Base URL:** `https://platform-api.wisprflow.ai/api/v1/dash`
- **The live (WebSocket) endpoint used by the mobile app:** `wss://platform-api.wisprflow.ai/api/v1/dash/client_ws?client_key=Bearer <token>`
- **Audio:** 16 kHz, 16-bit, mono, sent in **1-second packets**.
- They refresh the token if the server answers 403, and allow a 120-second timeout for large uploads.
- Corsair **removes audio and tokens from error logs** so they never leak. A good privacy habit for us too.

**What we take:** the exact endpoints and audio format (section 9), the token-refresh pattern, and not logging audio.

---

## 8. Data repos

| Repo | What's inside | Licence | Our use |
|---|---|---|---|
| [Vonter/bbmp-citizen-grievances](https://github.com/Vonter/bbmp-citizen-grievances) | **1.23 million real Sahaaya complaints** (2020 to Aug 2026): category, sub-category, ward, zone, status, channel, officer role, rating | ODbL (must credit; share-alike if we republish changed data) | Real category names, statuses and pilot ward spellings; numbers for the pitch (see GOV_FIELDS.md) |
| [datameet/Municipal_Spatial_Data](https://github.com/datameet/Municipal_Spatial_Data/tree/master/Bangalore) | Bengaluru **ward boundary maps** (GeoJSON, 243 wards, 2022) | CC BY-SA 2.5 India | Find "Malleshwaram" or "Rajaji Nagar" from a GPS point |
| [coding-parrot/pothole-reporter](https://github.com/coding-parrot/pothole-reporter) | Android app: AI detects potholes in photos and emails the right Karnataka local body. Includes **Karnataka local-body list + ward polygons + officer contacts** | MIT | Reference for routing beyond Bengaluru at the finale |

---

## 9. How the voice APIs work

### Speech-to-text ("STT"): turning the citizen's voice into text

> **Updated 28 Nov 2026 from Sarvam's current docs:** speech-to-text now defaults to `saaras:v4` (`saaras:v3` is legacy), `mode` still accepts `codemix`, and a new `keyterms` field (up to 50 terms, 64 characters each, v4 only) lets us pass local place names. Text-to-speech takes **`language_code`** (not `target_language_code`), up to 2,500 characters; the default `bulbul:v3` voice is `shubh`. The code in `server/speech.js` follows these.

**Sarvam (our main option)**
```
POST https://api.sarvam.ai/speech-to-text
Header:  api-subscription-key: <SARVAM_API_KEY>
Body (multipart form):
  file          = recording.webm     ← type must be "audio/webm", NOT "audio/webm;codecs=opus"
  model         = saaras:v3
  mode          = codemix            ← keeps "Road alli dodda pothole ide" as spoken
  language_code = kn-IN | hi-IN | ta-IN | en-IN
Reply: { "transcript": "...", "language_code": "kn-IN" }
```

**Wispr Flow (the hackathon's partner; needs approved access)**
```
POST https://platform-api.wisprflow.ai/api/v1/dash/api
Header:  Authorization: Bearer <WISPR_API_KEY>
Body (JSON): { "audio": "<base64 16 kHz WAV>", "language": ["kn"],
               "context": { "dictionary_context": ["Malleshwaram", "Sampige Road", "8th Cross"] } }
Reply: { "id": "...", "text": "...", "detected_language": "kn", "total_time": 432 }
```
- `dictionary_context` lets us tell Wispr our **local place names** in advance, which should help with landmarks.
- The browser records webm, but Wispr wants **WAV at 16 kHz**. We convert in the browser with the Web Audio API (resample + write a WAV header). That's about 40 lines of our own code.
- For the browser, our server swaps the org key for a **short-lived token** (`generate_access_token`), so the real key stays secret.

**Browser built-in (works with no key)**
- Chrome's Web Speech API (`SpeechRecognition`) with `lang = "kn-IN"`. Free, but it only works well in Chrome, and audio goes to Google.

### Text-to-speech ("TTS"): the app speaking back

**Sarvam Bulbul**
```
POST https://api.sarvam.ai/text-to-speech
Header:  api-subscription-key: <SARVAM_API_KEY>
Body: { "text": "ಯಾವ ಸಮಸ್ಯೆ ತಿಳಿಸಬೇಕು?", "target_language_code": "kn-IN",
        "speaker": "<voice>", "model": "bulbul:v3",
        "output_audio_codec": "wav", "speech_sample_rate": 24000, "pace": 0.9 }
Reply: { "audios": ["<base64 wav>"] }
```

**Browser built-in:** `speechSynthesis` speaks Kannada, Hindi or Tamil only if the phone has those voices installed (most Androids with Google TTS do; Linux desktops usually don't).

### What none of them give us
**A confidence score.** The spec says "re-ask when confidence is below 0.8", but neither Sarvam nor Wispr returns one. So we compute our own:
- Does the place match a known landmark or road?
- Is the number clear ("5th" vs "15th")?
- Is the answer empty or very short?
- Did two tries disagree?

---

## 10. What we do differently

| Gap in every other project | Heli Saaku |
|---|---|
| Voice is one message, or an add-on to a chatbot | **The whole flow is a spoken conversation** that asks only what's missing |
| English or Hindi only | **Kannada, Hindi, Tamil, English and code-mixed speech** |
| The location is a map pin the user must drop | **Spoken landmark** ("Ganesha temple hatra") checked against a landmark list and **read back** |
| No check before filing | **Read-back**: changes only the item that was wrong; unsure items marked for the officer |
| Hazards treated like any other complaint | **Hazard override** in any step: "call 112", red banner, URGENT |
| Needs keys to start | **Starts with no keys**: simulated voice, the browser's own voice, and pre-recorded prompts |
| Closes when the officer says so | **Closes only when the citizen says "fixed"**, by voice |
| Their own categories | **Sahaaya's real category names**, ready to feed the city's system |

---

## 11. Our technology choices

| Part | Choice | Why |
|---|---|---|
| Server | **Node.js 24 + a small HTTP server** (no heavy framework) | One `docker compose up`, starts in a second, easy for judges |
| Web app | **Plain HTML, CSS and JavaScript modules**, no build step | Nothing to compile inside Docker; the glossy design ports straight from the mockups |
| Storage | **A JSON file** in a Docker volume, seeded with demo data | No database server to set up; fine for a prototype |
| Live dashboard | **Server-Sent Events** | The officer screen updates the moment a citizen files, with no library |
| Conversation | **Our own state machine** (the 9 steps) + **our own keyword and rule understanding** in 4 languages | Works with no AI key; predictable; testable |
| Optional AI | An LLM (Claude or Sarvam-M) for harder sentences, **only if a key is set** | Better understanding when available, never required |
| Voice in | **Wispr Flow → Sarvam → browser → simulated**, the first that's available | Matches the hackathon partner, but never blocks |
| Voice out | **Pre-recorded prompts** (generated once with Sarvam, saved in the repo) → Sarvam live → browser voice | Judges hear real Kannada, Hindi and Tamil **even with no key** |
| Maps | **Leaflet + OpenStreetMap** tiles | Free, no key |
| Duplicates | Same Sahaaya category + open + within **50 m** (haversine) | Simple and explainable |
| SLA | Per category, plus a **`DEMO_FAST_SLA`** switch | Shows "overdue → escalated" live in the video |
| Docker | One service, `ports: 3000:3000`, settings via `environment:` with empty defaults, **no required `.env`** | Avoids JanSamadhan's mistake |
| Honesty | `REAL_VS_SIMULATED.md` + a Settings screen showing each engine's state ("key not set") | Judges see exactly what's live |

---

## 12. Still to do

| # | Item | Who | Why |
|---|---|---|---|
| 1 | **Apply for Wispr Flow API access** (enterprise@wisprflow.ai, or ask on the hackathon Discord) | You | Access needs approval; until then Sarvam or the browser does live voice |
| 2 | **Get a Sarvam API key** (dashboard.sarvam.ai) | You | Needed once to make the Kannada, Hindi and Tamil prompt audio, and for live voice in the video |
| 3 | GitHub repo name (e.g. `heli-saaku`) + your OK to create it **public** | You | Required for submission |
| 4 | **2–3 real users** test it unaided on 29 Nov (an auto driver, a vendor, an elderly person) | You | Required by the brief; film it for the video |
| 5 | Landmark list for Malleshwaram and Rajaji Nagar (temples, bus stops, markets, schools) from OpenStreetMap | Me, during the build | Landmark-only location and "two Ganesha temples" |
| 6 | Ward outlines for the 2 wards from the DataMeet maps | Me, during the build | Find the ward from GPS |
| 7 | Live link (optional bonus, must stay up until 2 Dec), e.g. Render or Railway free tier | Decide later | Small bonus |
| 8 | Pitch deck PDF (text-heavy) + 3-minute video script | Me drafts, you record | Required |
