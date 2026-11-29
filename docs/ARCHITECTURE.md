# Heli Saaku: software architecture

A voice-first complaint assistant. Plain Node.js on the server, plain JavaScript modules in the browser: no framework and no build step. The only runtime dependencies are the official Anthropic and Google AI SDKs, both optional. Every file is under 400 lines.

## Layers

```
 Browser (public/)                                  Server (server/)
 ┌────────────────────────────────┐   HTTPS/JSON    ┌───────────────────────────────────────────┐
 │ Pages     index · app · officer│ ─────────────▶  │ index.js     start-up, request handler    │
 │ i18n/     page language        │                 │ routes/      citizen · officer · speech · │
 │ js/       talk · review · track│ ◀── SSE ──────  │              config     live.js  updates  │
 │           officer-map · detail │   live status   │ auth.js      officer sign-in, own ward    │
 │ voice     vad · audio · voice  │                 │ ───────────────────────────────────────── │
 │ widget    embed.js · org.js    │                 │ engine.js    the conversation (states)    │
 └────────────────────────────────┘                 │ conversation/ facts · review and filing   │
                                                    │ nlu.js       rules: understand speech     │
                                                    │ llm.js       AI: Claude / Gemini / Sarvam │
                                                    │ forms/       write-up + one file per form │
                                                    │ places · catalog · regions   domain data  │
                                                    │ speech.js    Sarvam / Wispr speech        │
                                                    │ store.js     complaints, merging, events  │
                                                    │ i18n.js      what the assistant says      │
                                                    └───────────────────────────────────────────┘
```

| Layer | Files | Job |
|---|---|---|
| **Routes** | `server/routes/` (`citizen.js`, `officer.js`, `speech.js`, `config.js`), `server/http.js`, `server/live.js` | The API, one file per audience; shared HTTP helpers; live updates |
| **Assessment** | `server/assess.js` | Seriousness (rules always; AI adds an analysis and, with Claude or Gemini, looks at the photo). The AI can raise the level, never lower it below the rules for a danger. Genuineness is signals for the officer, who verifies by phone. No name or phone is sent to the AI |
| **Officer access** | `server/auth.js` | Officer sign-in (scrypt hashes, HttpOnly cookie, lockout after 5 wrong tries) and who may see which complaint: a ward, a zone or everything |
| **Transport** | `server/index.js`, `server/tls.js` | HTTP + optional HTTPS (for phones), JSON API, static files, live updates (server-sent events), security headers |
| **Conversation** | `server/engine.js`, `server/conversation/` | The flow as a fixed state machine: `PERSON → ISSUE → LOCATION → DETAILS → PHOTO → (PIN) → EXTRA → REVIEW → FILED → NEXT`. PERSON first asks what the state form requires (name, gender, father's or husband's name; then 60+, ex-serviceman, phone); a citizen who starts with the problem gets these after the photo. Street, ward (area), zone, taluk and PIN code come from the map point or the PIN (`geocode.js`); DETAILS asks each missing detail at most twice; EXTRA asks "anything else?". |
| **Understanding** | `server/nlu.js` (rules), `server/llm.js` (AI) | Turn a sentence into facts: problem, place, since when, harm, yes/no. Rules work with no key; AI is optional |
| **Domain data** | `catalog.js`, `places.js`, `regions.js`, `data/` | Problem types mapped to real Sahaaya categories; pilot wards and landmarks; regions and their government forms |
| **Forms** | `server/form.js` → `server/forms/` (one file per portal) | Writes the description (never adds facts) and fills Sahaaya, Karnataka Praja Seva, CPGRAMS and eGov DIGIT forms, field by field |
| **Speech** | `server/speech.js` (cloud), `public/vad.js`, `public/audio.js`, `public/js/voice.js` | Listening and speaking: the phone's own engines, or Sarvam / Wispr Flow by key; voice activity detection on the phone |
| **Storage** | `server/store.js` | Complaints in a JSON file, duplicate merging (same problem within 50 m), status history, events |
| **Language** | `server/i18n.js` (assistant), `public/i18n/` (page) | Everything in English, ಕನ್ನಡ, हिन्दी, தமிழ் |
| **Citizen UI** | `public/app.js` + `public/js/*` | `core` helpers · `voice` in/out · `talk` conversation · `review` editable form · `track` status · `personas` test voices |
| **Officer UI** | `public/officer.*`, `public/js/officer-map.js`, `public/js/officer-detail.js` | Sign-in; own ward only, on a map and an urgent-first list; directions; the forms ready to copy with a link to each portal; status buttons |
| **Embedding** | `public/embed.js`, `public/org.js` | One-line widget for any website; the deploying department's own logo |

## One spoken sentence, end to end

1. The phone records until the voice activity detector hears the person stop (`vad.js`).
2. The words come from the phone's recogniser, or from Sarvam / Wispr through `POST /api/stt`.
3. `POST /api/session/:id/say` → `engine.step()`:
   1. **Danger check first**: keywords, every sentence, never skipped (`nlu.detectHazard`).
   2. AI-first mode only: the AI reads the sentence in context (`llm.readTurn`), checked against the citizen's own words.
   3. The current state's handler takes the facts, preferring the rules for explicit words and numbers, and decides the next question.
4. The reply is shown and spoken (`voice.speak`: Sarvam or the phone), then the mic opens again (hands-free).
5. At REVIEW the citizen sees and edits the form; "haan" files it. `store.file()` merges duplicates and notifies the officer screen live.

## Design rules (enforced in code and tests)

- **The code owns the flow; understanding is pluggable.** The state machine is the same with rules, Claude, Gemini or Sarvam.
- **Safety first.** The danger keywords run before anything else, even if the AI misses them.
- **Nothing invented.** Every AI fact must quote the citizen's words (`llm.validate`, `validateTurn`). Numbers the citizen never said are rejected, and so is local text in the wrong script. The AI may not pick one of two similar landmarks by guessing.
- **Rules win where they are exact.** Explicit problem words ("kachra") and numbers ("eradu vaara") come from the rules. Each rule here exists because a real test caught the AI getting it wrong.
- **Always a fallback.** Wispr → Sarvam → the phone for speech; AI → rules for understanding; the app works with no keys at all.
- **Keys stay on the server**; audio is never logged or stored; phone numbers are masked outside the citizen's own view.
- **Officers see only their own area.** Every officer route checks the sign-in and the complaint's ward (`auth.canSee`).

## Extending it

| To add | Change |
|---|---|
| A new state or city portal | One entry in `regions.js` + one file in `server/forms/` added to `forms/index.js` (after reading the live form) |
| A new problem type | One entry in `catalog.js` (keywords in each language + Sahaaya category) |
| A new language | Columns in `server/i18n.js`, `public/i18n/strings-*.js` and the keyword lists in `nlu.js` |
| A new AI or speech provider | One branch in `llm.callJson` or `speech.js`; the checks stay the same |

## Tests

`npm test` runs 55 tests with no network and no keys (AI and speech are faked where needed). They cover:
- the Kannada, Tamil and Hindi flows;
- the danger check;
- duplicate merging and spoken and typed edits;
- the portals' text rules;
- regions (Punjab city, anywhere in India);
- the speech engine choice and exact Sarvam / Wispr requests;
- voice activity detection;
- AI-first mode, including regression tests for every AI mistake found in real runs;
- officer sign-in: no access without it, a ward officer refused outside their ward, lockout after five wrong passwords.
