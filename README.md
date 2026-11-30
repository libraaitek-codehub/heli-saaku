# Heli Saaku · ಹೇಳಿ ಸಾಕು · "Just say it"

**Report a civic problem by speaking, in your own language. No forms.**

Heli Saaku is a voice-first complaint assistant for Indian cities, piloted for Bengaluru. A citizen says the problem in Kannada, Hindi, Tamil or English, or a mix ("Road alli dodda pothole ide, two weeks aaytu"). The assistant asks only what is missing, warns at once about danger, writes the complaint out clearly, and lets the citizen check and change it before filing. The city gets a complete, correctly routed complaint, with the government forms (Sahaaya, Karnataka Praja Seva, CPGRAMS, eGov DIGIT) already filled in.

> **Status:** working prototype (Nov 2026). It runs with **no API keys**; keys only add better voice and understanding.

> **Live demo:** https://heli-saaku.onrender.com (free hosting: the first visit after a quiet spell takes about a minute to wake up).
>
> **Try it in a minute:** `docker compose up`, then
> - **Citizen:** open http://localhost:3000/report and speak (or type) a problem.
> - **Officer:** open http://localhost:3000/officer and sign in as `ward45` (Malleshwaram), `ward99` (Rajaji Nagar), `west-zone` or `supervisor`, all with the demo password **`heli-saaku-demo`**. Each officer sees only their own area. [More below](#officer-sign-in).

---

## Contents

1. [Why](#why)
2. [What it does](#what-it-does)
3. [Quick start](#quick-start)
4. [Test on a phone (https)](#test-on-a-phone-https)
5. [Configuration](#configuration)
6. [Voice and AI engines](#voice-and-ai-engines)
7. [Languages](#languages)
8. [Regions and government forms](#regions-and-government-forms)
9. [Add it to any website](#add-it-to-any-website)
10. [Privacy, consent and safety](#privacy-consent-and-safety)
11. [Pages and API](#pages-and-api)
12. [Project structure](#project-structure)
13. [Tests](#tests)
14. [Known limits](#known-limits)
15. [Research, design and data credits](#research-design-and-data-credits)

---

## Why

- Bengaluru's **Sahaaya** system receives about **1,070 complaints a day**, and **36% already arrive by phone call**, where staff fill the form for the caller. This is from our analysis of 1.23 million public Sahaaya records ([docs/GOV_FIELDS.md](docs/GOV_FIELDS.md)).
- **The government forms are hard to use.** Karnataka's Praja Seva form asks for a self-written description of at least 25 words, up to 7 dropdowns, district and taluk, and an OTP. CPGRAMS needs a login and a captcha, and accepts only English text.
- **The existing voice tools stop short.** The government's own voice chatbot (CPGRAMS "Samadhan Didi") classifies the sentence and forwards it. It doesn't ask where, doesn't merge duplicates, and doesn't let the citizen fix a mistake (tested 28 Nov 2026; see [docs/FORMS.md](docs/FORMS.md)).

## What it does

| Step | What happens |
|---|---|
| **0. About you** | First: your name and gender (asked together), and your father's or husband's name (all three required; gender options are the forms' own: male, female, other), then 60+? and ex-serviceman? (can skip), the mobile number if not given, and where you live ("same area" or your address, for CPGRAMS; can skip). If you start with the problem instead, it is taken first and these are asked after the photo. A danger report is never held up. |
| **1. Say it** | By mic, by typing, or with Wispr Flow dictation. Mixed languages are fine. |
| **2. Danger first** | "Live wire", "open manhole", "gas leak": *stay away, call 112*, filed **URGENT**. This runs on every sentence, before anything else. |
| **2b. Where** | Say a landmark, tap *Use my location*, or **Pick on map**: it opens at your live location (a blue dot that follows you), the pin stays in the middle while you move the map under it, a search box finds any road, area or landmark, and the address under the pin updates as you move. The nearest known landmark and ward are matched. |
| **3. Only what's missing** | It asks where (and *which* of two Ganesha temples), since when, and whether anyone was hurt. Never more than two questions at a time, and it skips what you already said. |
| **3b. Last questions** | The street, ward (area), zone, taluk and PIN code are found from the map point (OpenStreetMap), or from the PIN code if that is all we have; the PIN is asked only if the map cannot tell. Then: *"Have you complained about this before?"* (and the number, if you have it), which CPGRAMS takes as the earlier reference. A detail not answered ("since when?", "anyone hurt?") is asked once more, with buttons; "I don't know" is accepted. Then: *"Anything else you'd like to add?"* Extra details are kept word for word, and any fact in them is used. |
| **4. Check your complaint** | The complaint written out in English (for the city) and in your language, with your own words underneath. Below it, **your complaint form, filled**, in your language: the problem, the place (landmark, street, ward and ward number, zone, PIN code) and you. Tap **Edit** to see only the fields you can change, by voice or typing; *Done* goes back. The government portals' own forms (Sahaaya, Praja Seva, CPGRAMS) are filled behind the scenes for the officer. |
| **5. File** | Say "haan" or tap *File*. Reports of the same open problem within 50 m are **merged** ("6 people reported this"). |
| **6. Officer** | Signs in and sees **only their own ward**, on a map and in a list: urgent first, then most reported. *Directions* opens the spot in Google Maps. Each complaint has an **assessment**: how serious (level and score out of 10, with reasons), whether it looks genuine (signals, not proof), what the **photo** shows (with a Claude or Gemini key), and the next step. The officer can **show the number and call** the citizen (each reveal is logged), record what the call found (*verified*, *not genuine*, *not responding*), write **notes**, and **close** with a reason the citizen hears. The forms are ready to copy, with a button to open Sahaaya, Praja Seva or CPGRAMS. *Mark in progress* or *Resolved*. |
| **7. Updates** | The citizen's phone **speaks** the status change; *My complaints* shows the history. |

Also included:
- **Test voices** (three scripted citizens), so a demo never depends on a microphone.
- **Light and dark themes.**
- **A one-line website widget** with the department's own logo.
- **A home page.**

## Quick start

**Docker (recommended):**

```bash
docker compose up --build
```

**Without Docker** (Node 20 or newer):

```bash
npm install
npm start
```

Then open:

| Page | Address |
|---|---|
| Home page | http://localhost:3000 |
| Report a problem (citizen app) | http://localhost:3000/report |
| Ward officer dashboard (sign-in) | http://localhost:3000/officer |
| Widget demo (another website) | http://localhost:3000/embed-demo |
| Terms and privacy notice | http://localhost:3000/terms |

No keys are needed. The app starts with ten sample complaints in two pilot wards (Malleshwaram, Rajaji Nagar) so the officer view isn't empty. Data is kept in `runtime/complaints.json` (a Docker volume when using Docker).

### Officer sign-in

The officer dashboard is not linked from the citizen pages (only a small *Staff sign-in* link in the home page footer), and every officer API needs a sign-in. Each officer sees **only the complaints in their own area**, on a map (OpenStreetMap) and in a list. Beside them, **Your area at a glance**: what needs attention now (danger, serious but not started, no update for 7 days), open complaints by problem, hotspots, and this week's numbers; one click opens any of them. The government forms open in small sections ("3 of 5 filled"), each with its own Copy button.

**Table: all complaints** (the switch above the map) shows every complaint in the officer's area, solved or not: number, problem, place, ward, when reported, how many people, seriousness, status, **who it is assigned to** and the last update. Search, filter (status, problem, assigned to me), sort by any column, and download it as CSV. **View** opens the complete complaint in a side panel. Each complaint belongs by default to the officer for its place (ward, then zone, then supervisor); any officer covering the place can reassign it, and the history records who did. Citizens never see the assignment.

Demo accounts (all share the demo password **`heli-saaku-demo`**):

| Officer ID | Sees |
|---|---|
| `ward45` | Ward 45 · Malleshwaram (Assistant Engineer) |
| `ward99` | Ward 99 · Rajaji Nagar (Assistant Engineer) |
| `west-zone` | Every ward in the West zone, plus places still to be checked |
| `supervisor` | Every complaint, every region |

Ward numbers are from the BBMP 198-ward list; check them against the current Greater Bengaluru list before a pilot.

For a real deployment, switch the demo accounts off with `OFFICER_DEMO=off` and add real ones (the password is asked for and stored only as a scrypt hash):

```bash
npm run officer:add -- --id ae-hebbal --name "A. Kumar" --designation "Assistant Engineer" --ward Hebbal --ward-no 22
```

Use `--zone West` or `--all` instead of `--ward` for zone officers and supervisors. Accounts are kept in `data/officers.json` (or the file in `OFFICERS_FILE`).

How it is protected: random session token in an `HttpOnly`, `SameSite=Strict` cookie (`Secure` on HTTPS), 8-hour sessions, sign-in paused for 15 minutes after five wrong passwords, and a ward officer is refused (403) for any complaint outside their ward. The dashboard can't be embedded in other websites and asks search engines not to index it.

## Test on a phone (https)

Phones only allow the microphone on secure (`https`) pages. For local testing:

```bash
npm run https
```

This prints an address like `https://192.168.x.x:3443/report`. Then:
1. **On a phone on the same Wi-Fi** (mobile data off), open that address.
2. **The phone warns** that the certificate isn't trusted, because it was made on this computer. Tap **Advanced → Proceed** once.
3. **Allow the microphone.**

If the phone can't reach the computer, the computer's firewall is probably blocking it. On Ubuntu:

```bash
sudo ufw allow from 192.168.0.0/16 to any port 3443 proto tcp
```

The certificate (`runtime/certs/`, never committed) is remade automatically if the computer's address changes. For a real deployment, use a proper certificate (a hosting platform or a reverse proxy) instead.

## Configuration

Copy `.env.example` to `.env`. **Every setting is optional.**

| Setting | What it does | Default |
|---|---|---|
| `SARVAM_API_KEY` | Sarvam speech (listening `saaras:v4`, speaking `bulbul:v3`) and Sarvam's LLM (`sarvam-105b`) | not set: phone's own voice, rules |
| `SARVAM_SPEAKER` | Sarvam voice name, e.g. `shubh`, `priya`, `kavya` | `shubh` |
| `SARVAM_LLM_MODEL` | Sarvam chat model | `sarvam-105b` |
| `WISPR_API_KEY` | Wispr Flow speech-to-text (access needs approval from Wispr) | not set |
| `ANTHROPIC_API_KEY` | Claude for understanding and writing the description | not set |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini for the same | not set; `gemini-3.8-flash` |
| `LLM_PROVIDER` | Force `claude`, `gemini`, `sarvam`, or `rules` (AI off) | automatic |
| `UNDERSTANDING` | `rules-first` or `ai-first` (see below) | `rules-first` |
| `ORG_NAME`, `ORG_LOGO_URL` | The deploying department's name and logo ("Provided by …") | empty: none shown |
| `EMBED_ALLOWED_ORIGINS` | Websites allowed to embed the widget (space-separated) | any website |
| `PORT`, `HTTPS_PORT` | Ports | `3000`, `3443` |
| `DATA_DIR` | Where complaints and certificates are stored | `./runtime` |

Plain `node` reads `.env` itself; Docker Compose passes the same variables.

## Voice and AI engines

**Listening and speaking follow the keys you set:**

| Keys set | Listens with | Speaks with |
|---|---|---|
| none | the browser's own recogniser (Chrome: Google, Edge: Microsoft, Safari: Apple) | the phone's own voice |
| `SARVAM_API_KEY` | Sarvam `saaras:v4`, code-mix mode, local place names as key terms | Sarvam `bulbul:v3` |
| `WISPR_API_KEY` + `SARVAM_API_KEY` | Wispr Flow (Sarvam if Wispr fails) | Sarvam `bulbul:v3` |
| `WISPR_API_KEY` only | Wispr Flow | the phone's own voice |

If a cloud service fails, the app falls back (Wispr → Sarvam → phone) and the conversation carries on. Keys stay on the server; audio is never logged or stored.

**The mic:**
- A small mic button sits in the type bar. Voice activity detection on the phone ([public/vad.js](public/vad.js)) ends the turn about 1.2 s after you stop speaking.
- **Hands-free** (the mic opening by itself after each question) is **off by default**, so dictation tools such as Wispr Flow can type into the box, which is focused after every question. The *Hands-free* switch turns it on. It then re-asks after 8 s of silence, and lets you interrupt the assistant.

**Understanding:**
- **AI choice:** Claude, Gemini or Sarvam (in that order if several keys are set), or rules only.
- **`rules-first`** (default): the rules understand most sentences; the AI helps when they can't, and writes the description.
- **`ai-first`:** the AI reads every sentence in context (the problem, which place, since when, harm, yes/no, corrections); the rules fill gaps. Tested with Sarvam: about 1 s per turn.
- **In both modes:**
  - the danger keywords always run first;
  - every AI fact must quote the citizen's own words, or it is dropped;
  - numbers and explicit problem words ("kachra", "eradu vaara") come from the rules;
  - the AI may not pick one of two similar landmarks by guessing;
  - if the AI takes over 6 s or fails, the rules take over.

  Each of these rules exists because a real test caught the AI getting it wrong ([test/aifirst.test.js](test/aifirst.test.js)).

## Languages

- **The whole page follows one language switch:** English, ಕನ್ನಡ, हिन्दी or தமிழ். That covers every button, label, message and form field, the app name, and the assistant's voice. Your choice is remembered, and `?lang=kn` in the address sets it.
- **Kept in English on purpose,** and labelled as such:
  - the description sent to the city;
  - the official field names of the government forms.
- **The officer dashboard** is English only.

## Regions and government forms

| Region | Forms filled | Places |
|---|---|---|
| `bengaluru` (default) | **Sahaaya** (15 fields), **Karnataka Praja Seva** (24 fields, 3 steps), **CPGRAMS** (21 fields) | Pilot wards and landmarks |
| `digit` + state + city | **eGov DIGIT PGR** (18 fields, real service codes such as `DamagedRoad`) + CPGRAMS | The citizen's own words + GPS |
| `india` + state | CPGRAMS only (every state) | The citizen's own words + GPS |

- **Checked against the live sites:** the forms follow the portals' real fields in their own order, as read on 28 Nov 2026 ([docs/FORMS.md](docs/FORMS.md)).
- **Never filled by us:** OTPs, captchas, gender or a father's or spouse's name. Fields that need these are marked "asked only if sent there".
- **Adding a state** is one entry in [server/regions.js](server/regions.js) plus a form pack in [server/form.js](server/form.js).

## Add it to any website

```html
<script src="https://YOUR-HOST/embed.js" data-lang="kn" data-theme="light"
        data-region="bengaluru" data-org="Your department" data-logo="/your-logo.png" async></script>
```

**How it works:**
- A floating mic button opens the full chat: a panel on laptops, full screen on phones.
- It runs in an isolated frame, so it can't read the host page, and the host page's styles can't break it.

**Options:**
- `data-lang`, `data-theme`, `data-position` (`left` or `right`), `data-label`
- `data-region` (plus `data-state` and `data-city` for other regions)
- `data-org`, `data-logo`
- `data-button="false"` to use only your own button

**JavaScript for the host page:**
- `HeliSaaku.open()` and `HeliSaaku.close()`
- `HeliSaaku.on('filed', ({ id, merged, urgent }) => …)`. Only the complaint number and these flags are shared.

**Logos:** the State Emblem of India is restricted by law, so the widget ships no government emblem; each department supplies a logo it is entitled to use. The demo uses a made-up placeholder logo.

## Privacy, consent and safety

- **Mobile number:** optional.
  - **Consent:** when a number is typed, a tick box asks for consent and links to the [Terms and privacy notice](public/terms.html). Starting is blocked until it's ticked or the number is cleared.
  - **The server ignores a number sent without consent,** and stores the time of consent with the complaint.
  - **Masked** on the officer screen. **Never sent to any AI service.**
- **Terms and privacy notice:** the page (`/terms`) is a **sample written for the prototype**, following the shape of India's DPDP Act 2023: what is collected, why, who sees it, how long it's kept, your rights, and the grievance contact. A real deployment must review it and fill in the bracketed details. It is not legal advice.
- **Name and personal details** (gender, father's or husband's name, 60+, ex-serviceman, where you live) are asked first because Praja Seva and CPGRAMS require them; name, gender and father's or husband's name are required, as on the state form (except for a danger report). They are kept out of the complaint words and **never sent to an AI service**; only the officer handling the complaint sees them.
- **Address lookup** (street, ward, zone, taluk, PIN) sends only the place (map point or place words) to OpenStreetMap's Nominatim, never anything about the person. `GEOCODER=off` turns it off; a real deployment should host its own geocoder.
- **Audio** is never stored or logged; only the words are kept with the complaint.
- **Not an emergency service:** danger reports say "call 112" first.
- **Never automated:** no government logins, OTPs or captchas; nothing is filed in a citizen's name without their "haan".
- **Officers sign in** and see only their own ward; see [Officer sign-in](#officer-sign-in).

## Pages and API

| Method and path | What it does |
|---|---|
| `GET /` · `/report` · `/officer` · `/terms` · `/embed-demo` · `/embed.js` | Pages and the widget |
| `GET /api/config` | Languages, regions, active engines, department name and logo |
| `POST /api/session` | Start a conversation `{ lang, phone?, consent?, region?, state?, city? }` |
| `POST /api/session/:id/say` | One turn `{ text? , choice? , gps? , photo? , file? }` → the reply, next state, review form or filed number |
| `POST /api/session/:id/field` | Change one field on the review form `{ key, value }` |
| `POST /api/stt` · `POST /api/tts` | Cloud speech to text (WAV in) and text to speech (WAV out) |
| `GET /api/complaints/:id` · `/api/my-complaints?phone=` | A complaint's status, a citizen's complaints |
| `POST /api/officer/login` · `POST /api/officer/logout` · `GET /api/officer/me` | Officer sign-in (cookie) |
| `GET /api/officer/complaints` · `GET /api/officer/complaints/:id/forms` · `POST /api/officer/complaints/:id/status` | Signed in: the officer's own area only (403 outside it) |
| `GET /api/officer/complaints/:id/team` · `POST …/assign` | The officers who cover the place; assign to one of them (logged in the history) |
| `GET /api/officer/complaints/:id/assessment` · `POST …/phone` · `POST …/note` | Assessment (rules, or AI with `?refresh=1` to ask again); the number to call (logged); a note and call outcome |
| `GET /api/events` | Live updates (server-sent events): signed-in officers get their area; `?ids=` gives a citizen their own complaints |
| `GET /api/stats` | Counts for the home page |

## Project structure

```
server/          Node server (no framework)
  index.js         start-up, the request handler, HTTPS for phones
  http.js          shared HTTP helpers (JSON, bodies, static files)
  routes/          the API, one file per audience: citizen · officer · speech · config
  live.js          live updates (server-sent events)
  auth.js          officer sign-in, sessions, who sees which ward
  assess.js        how serious and how credible a complaint is, and what its photo shows
  engine.js        the conversation (state machine)
  conversation/    facts.js (facts from a sentence) · closing.js (name, gender, "anything else?") · review.js (review and filing)
  person.js        names and gender from speech, in 4 languages
  nlu.js           rule-based understanding, 4 languages
  llm.js           optional AI (Claude, Gemini, Sarvam) with fact checks
  form.js          the forms layer in one import; the parts are in forms/:
  forms/           describe.js (written-out description) · fields.js (field shape, text rules)
                   sahaaya.js · ipgrs.js · cpgrams.js · digit.js (one per government form)
                   common.js (one form with every detail) · index.js (which forms per region) · edits.js (citizen's review form)
  speech.js        Sarvam / Wispr speech     tls.js   local https certificate
  catalog.js · places.js · regions.js        problem types, landmarks, regions
  store.js         complaints, merging, events     i18n.js  what the assistant says
public/          the browser side (plain JS modules, no build)
  index.html · app.html · officer.html · terms.html · embed-demo.html
  app.js + js/     core · voice · talk · review · track · personas
  officer.js · officer.css · js/officer-map.js · js/officer-detail.js · js/officer-verify.js · js/officer-overview.js · js/officer-table.js · js/officer-util.js
                   officer dashboard, map, one complaint, assessment and verification
  i18n/            page language: ui.js + strings in 4 languages
  vad.js · audio.js · embed.js · org.js · theme.js · styles.css
test/            65 tests (node --test), no network or keys needed
data/            Sahaaya categories and counts (ODbL), demo officer accounts
scripts/         add-officer.js
docs/            plan, architecture, government forms, research notes
```

Every code file is under 400 lines (the largest is about 330) and starts with a comment saying what it does; each function says why it works the way it does. How it fits together: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Tests

```bash
npm test
```

65 tests, with AI and speech faked, so they run offline with no keys. They cover:
- the Kannada, Tamil and Hindi conversations;
- the danger check;
- duplicate merging, and spoken and typed edits;
- the portals' text rules;
- regions;
- speech engine choice and the exact Sarvam and Wispr requests;
- voice activity detection;
- the AI checks, including a regression test for every AI mistake found in real runs;
- consent for the mobile number;
- the three test voices in the app, played line by line until each complaint is filed.

## Known limits

- **Landmark data covers only two pilot wards.** Elsewhere, the citizen's words and GPS are kept and the officer confirms the place.
- **Voice quality depends on the engine.** The browser's own recogniser varies by phone; Sarvam is better for mixed Kannada-English.
- **The Wispr Flow API** needs approval from Wispr, and hasn't been tested with a real key.
- **No SMS sending yet.** Status updates reach the citizen in the app.
- **The map** needs the internet (OpenStreetMap tiles); without it the list still works. Ward boundaries are not drawn yet.
- **Some Karnataka Praja Seva dropdowns** (below *Department*) load only after a choice on the live site, so the officer confirms those.
- **The terms are a sample.** See above.

## Research, design and data credits

| Where | What |
|---|---|
| [docs/PLAN.md](docs/PLAN.md) | Full product plan and roadmap |
| [docs/FORMS.md](docs/FORMS.md) | The real government forms, field by field (checked live), and the Samadhan Didi test |
| [docs/GOV_FIELDS.md](docs/GOV_FIELDS.md) | What each portal collects, and findings from 1.23M Sahaaya complaints |
| [docs/TECH_NOTES.md](docs/TECH_NOTES.md) | Similar projects, API notes (Sarvam, Wispr) and technology choices |

- **Sahaaya complaint data:** [Vonter/bbmp-citizen-grievances](https://github.com/Vonter/bbmp-citizen-grievances), Open Database License (ODbL). Source: BBMP / Bengaluru Smart City Limited. The derived lists in `data/` are shared under the same licence.
- **eGov DIGIT complaint types:** from [egovernments/egov-mdms-data](https://github.com/egovernments/egov-mdms-data) (reference data for Punjab).
- **Code licence:** MIT, see [LICENSE](LICENSE).
