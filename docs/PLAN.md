# Heli Saaku ("Just say it") — Product & Build Plan

> A voice-first, multilingual civic complaint assistant for Bengaluru.
> Citizens **speak**; the city receives a **complete, correctly routed** complaint.

Status: planning (no code yet) · Date: 27 Nov 2026
**Scope: a complete, production product used by real citizens and real ward officers, not a demo.** Simulated voice exists only as a testing tool and outage fallback.

> **Two stages.** This plan is the full product for the **finale (13 Dec)**. The **Round 2 build (due 30 Nov)** is a working slice of it on a lighter stack: Node + plain HTML/JS, one Docker service on port 3000, no keys needed (see [TECH_NOTES.md §11](TECH_NOTES.md)). The Expo / Next.js / PostGIS stack in §12 is for the finale.

---

## Table of contents

1. [Goals and principles](#1-goals-and-principles)
2. [Who uses what](#2-who-uses-what)
3. [Product surfaces at a glance](#3-product-surfaces-at-a-glance)
4. [Design system](#4-design-system)
5. [Citizen app — pages (mobile app + mobile web)](#5-citizen-app--pages-mobile-app--mobile-web)
6. [Public website — pages](#6-public-website--pages)
7. [Ward Officer Dashboard — pages](#7-ward-officer-dashboard--pages)
8. [Admin console — pages](#8-admin-console--pages)
9. [The conversation engine](#9-the-conversation-engine)
10. [Voice integration — five plans](#10-voice-integration--five-plans)
11. [Wake word / hands-free mode](#11-wake-word--hands-free-mode)
12. [Technical architecture](#12-technical-architecture)
13. [Data model](#13-data-model)
14. [API surface](#14-api-surface)
15. [Notifications and status updates](#15-notifications-and-status-updates)
16. [Privacy, safety and abuse](#16-privacy-safety-and-abuse)
17. [Demo data](#17-demo-data)
18. [Build roadmap](#18-build-roadmap)
19. [Testing plan](#19-testing-plan)
20. [Pilot metrics — how we measure](#20-pilot-metrics--how-we-measure)
21. [Risks and open questions](#21-risks-and-open-questions)
22. [Decisions needed from you](#22-decisions-needed-from-you)

---

## 1. Goals and principles

**Goal:** someone who cannot read, type or fill an English form files a usable complaint in **under 90 seconds**, just by talking.

**Design principles (these decide every argument later):**

| # | Principle | What it means in practice |
|---|---|---|
| 1 | **Voice is the interface, the screen is the backup** | Every prompt is spoken *and* shown in large text. Every button has an icon and a spoken label. |
| 2 | **One thing per screen** | The citizen never sees more than one question or one decision at a time. |
| 3 | **Ask only what's missing** | If the citizen already said "since two weeks", never ask "since when?". |
| 4 | **Never guess, never fabricate** | Low confidence → re-ask. Still unclear → file it with "officer to verify", plus the audio. |
| 5 | **Safety beats flow** | Hazard words interrupt everything, in any state. |
| 6 | **No app store, no login, no typing needed** | The web link works on any smartphone. The native app is a bonus, not a requirement. |
| 7 | **Honest status** | Never promise a repair date. A complaint closes only when the citizen confirms the fix. |
| 8 | **Officers get a form; citizens never do** | The structured complaint is *output* only. |

### 1.1 What makes it actually help people (not just look good)

An app that files complaints but doesn't get things fixed helps no one. These are product requirements, not nice-to-haves:

| # | Requirement | How we deliver it |
|---|---|---|
| 1 | **Complaints must reach someone who can fix them** | Integrate with the city's real grievance system and department routing from day one (section 14). Every complaint has a named owner officer. No parallel "dead letter" inbox. |
| 2 | **The citizen hears back, always** | Every status change is spoken to them in their language. The loop only closes when *they* say it's fixed (section 15). |
| 3 | **Nothing is lost** | Every turn is saved; a dropped call or dead battery resumes where it stopped. An offline queue on the app sends when the network returns. |
| 4 | **Works for the people who need it most** | Co-design with real auto drivers, vendors, migrant workers and elderly residents *before* building screens (section 18, Phase 0). Test on cheap phones, in traffic, in the rain. |
| 5 | **Help for people who can't use a phone at all** | **Saathi helpers**: trained volunteers (ward committee members, NGO staff, shopkeepers) and kiosks at ward offices, ration shops and bus stands file on someone's behalf through an assisted mode. The complaint stays in the citizen's name, and updates go to their number or the kiosk. |
| 6 | **Feature phones and no data** | The phone line (IVR) and WhatsApp are part of the full product, not optional extras (section 10.9). |
| 7 | **Officers want to use it** | It must save them time: merged duplicates, a clear location, photo, audio. If it adds work, they'll ignore it. Officer interviews and a shadowing week are part of Phase 0. |
| 8 | **Visible accountability** | Public ward dashboards show honest numbers: open, overdue, and confirmed fixed by citizens. Ward committees and local press can see them. |
| 9 | **Trust and safety** | Plain-spoken privacy, no phone numbers shown anywhere, hazard guidance (call 112) in every state. |
| 10 | **Keep learning** | Every failed or abandoned conversation is reviewed weekly (anonymised). Prompts, landmark lists and hazard words improve from real usage. |

---

## 2. Who uses what

| User | Device | Language | Surface |
|---|---|---|---|
| Kannada-speaking auto driver | Android phone, often low data | Kannada + English mix | Citizen app / mobile web |
| Hindi-speaking migrant worker | Cheap Android, shared phone | Hindi | Citizen mobile web (link via WhatsApp/SMS) |
| Elderly Tamil resident | Phone held by family, or a kiosk | Tamil | Citizen app / kiosk (hands-free) |
| Ward engineer / officer | Office desktop or laptop | English or Kannada | Officer Dashboard (web) |
| City admin / pilot team | Desktop | English | Admin console |
| Public, journalists, ward committees | Any | Any | Public website (stats, track complaint) |

---

## 3. Product surfaces at a glance

```
                        ┌──────────────────────────────┐
                        │      Shared backend + AI     │
                        │  (conversation engine, data, │
                        │   voice, notifications)      │
                        └───────────────┬──────────────┘
        ┌───────────────┬───────────────┼───────────────┬───────────────┐
        ▼               ▼               ▼               ▼               ▼
  Citizen mobile   Citizen native   Public website   Officer        Admin
  web (PWA)        app (Android/    (marketing,      Dashboard      console
  heli.city/talk   iOS)             track, stats)    (desktop)      (desktop)
        └──── same screens, same code ────┘
  Later: WhatsApp voice notes, IVR phone line, kiosk mode
```

**Key decision:** the citizen mobile web and the native app share the **same screens**. The native app only adds what a browser can't do well: background wake word, push notifications, reliable offline queue, and native mic quality.

---

## 4. Design system

### 4.1 Look and feel

- **Citizen side:** calm, warm, big. It should feel like talking to a helpful clerk, not using a government portal. Lots of white space, one huge mic, one question at a time.
- **Officer side:** dense and professional, like Linear or a good CRM. Lots of information, easy to scan, keyboard friendly.
- **Public website:** trustworthy and modern, like a well-made civic-tech site (think the *gov.uk* clarity, with warmer colour). Real numbers, no stock photos of smiling people.

### 4.1a Chosen visual direction for the citizen app: "glossy night"

Mockups: [Heli Saaku glossy app canvas](https://claude.ai/artifact/Cot5v8NVVh9gKeqbkW64PW). It has 6 screens: Home, Listening, Location, Read-back, Filed and Hazard. The read-back step is now the editable "Check your complaint" form (FORMS.md §6).

| Element | Treatment |
|---|---|
| Background | Deep midnight teal `#051519` with two soft light glows: teal top-left, marigold bottom-right. The glow moves to the mic while listening. |
| Cards | Frosted glass: a translucent white gradient, 1px light border, top inner highlight, background blur |
| Mic | A 3D glossy marigold **orb** with a white highlight on top, soft glow rings, pulsing rings and waveform bars while listening |
| Primary buttons | Glossy "candy" buttons (teal for Yes, marigold for Report another, red for Call 112) with a light sheen on the top half |
| Complaint number | Large number with a gradient fill and a soft glow |
| Hazard | The whole screen turns deep red, with a pulsing glossy red "Call 112" button |
| Motion | Pulse and waveform animations are switched off when "reduce motion" is on |

**Performance guardrails for cheap phones:**
- Background blur is expensive on low-end Android, so fall back to plain translucent cards when the device is slow (check memory and GPU at start-up).
- Glows are CSS only, with no images, to keep the page light.
- A **light version** is still needed for bright sunlight outdoors. It isn't designed yet.

The officer dashboard and public website stay cleaner. They borrow the orb, the colours and the glass cards only as accents.

### 4.2 Colour tokens

Colour always carries meaning; it's never decoration. Never use colour alone: every status also has an icon and a word.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--ink` | `#14212B` | `#E8EEF2` | Main text |
| `--paper` | `#FBFAF7` (warm off-white) | `#0F171D` | Background |
| `--surface` | `#FFFFFF` | `#16222A` | Cards |
| `--primary` | `#0E6B5C` (deep teal) | `#3FB8A3` | Brand, primary buttons, links |
| `--mic` | `#E8772E` (warm marigold) | `#F29A55` | The mic button and the listening glow only |
| `--hazard` | `#C62828` | `#FF5A52` | Hazard banner, URGENT, call 112. **Reserved; nothing else is red.** |
| `--amber` | `#B26A00` on `#FFF4DC` | `#FFC260` on `#3A2A0A` | Unresolved items, "officer to verify", overdue |
| `--ok` | `#2E7D32` | `#66BB6A` | Resolved, confirmed |
| `--muted` | `#5B6B76` | `#93A4AE` | Secondary text |

Contrast target: WCAG AA (4.5:1) everywhere; AAA (7:1) for citizen prompt text.

### 4.3 Typography

Indic scripts need proper fonts. System fallback fonts on cheap Androids often render Kannada and Tamil badly.

| Script | Font | Notes |
|---|---|---|
| Latin | **Inter** (UI), **Fraunces** or **Source Serif** (website headlines only) | |
| Kannada | **Noto Sans Kannada** | |
| Devanagari (Hindi) | **Noto Sans Devanagari** or **Mukta** | |
| Tamil | **Noto Sans Tamil** | |
| Others (Telugu, Malayalam, Bengali…) | Noto Sans family | Loaded only when that language is picked |

Load only the font for the chosen language, subset it and self-host it. This saves data on slow phones.

**Sizes on the citizen app:** prompt text 28–32px, body 20px, minimum 18px. Indic scripts get +10% line-height (stacked vowel signs need room). Officer dashboard: 14–15px body.

### 4.4 Components (shared library)

| Component | Where | Notes |
|---|---|---|
| `MicButton` | Citizen | 160px circle. States: idle, listening (pulsing marigold ring + live waveform), thinking (spinner), speaking (sound bars), disabled. Hold-to-speak **and** tap-to-toggle (settings). Haptic tick on press and release. |
| `PromptCard` | Citizen | Big text of what the assistant said + 🔁 replay button + 🐢 slow replay |
| `TranscriptBubble` | Citizen | "You said: …" in the citizen's own script, with a small ✏️ to correct by voice |
| `ConfirmBar` | Citizen | Two huge buttons: ✅ Yes / ❌ No, with icon, word and spoken label. Saying yes or no works too. |
| `HazardBanner` | Citizen | Full-width red, sticky, "Stay away. Call 112" with a one-tap `tel:112` button. Can't be dismissed for 10 seconds. |
| `CategoryGrid` | Citizen | Fallback after 3 failed voice attempts: 8 big pictogram tiles (no words needed) |
| `MapPinPicker` | Citizen | Fallback location: drag a pin; nearby landmarks shown as tappable chips |
| `StatusChip` | Both | Filed / Assigned / In progress / Resolved – awaiting you / Closed / Overdue / Escalated |
| `AudioPlayer` | Officer | Waveform, 1×/1.5× speed, jump-to-utterance from transcript |
| `ComplaintCard` | Officer | Category icon, summary, ward, landmark, report count badge, age, URGENT tag |
| `LanguagePicker` | Both | Tiles in native script: ಕನ್ನಡ · English · हिन्दी · தமிழ் · తెలుగు · മലയാളം · … Tapping a tile also *speaks* the language name. |

**Icons:** Lucide for UI, plus a custom set of 8 civic pictograms (pothole, garbage, streetlight, water, drain, tree, animal, other). They're drawn simply enough to read without words.

### 4.5 Accessibility and low-literacy rules

- Every visible label is also spoken; every action can be done by voice **or** tap.
- Touch targets ≥ 64px on the citizen side.
- Numbers (complaint ID) are shown large and spoken digit by digit: "four, eight, two, one".
- Screen-reader labels in the selected language.
- Respects system dark mode and "reduce motion".
- Works at 360px width (cheap Androids) and with a 200% system font size.
- Performance budget: citizen first load **< 200 KB** JS+CSS (excluding fonts and map). It must work on a 3G connection.

---

## 5. Citizen app — pages (mobile app + mobile web)

The citizen side is **5 real screens**. Everything else is a *state* or a *bottom sheet* inside the Talk screen, so the citizen never "navigates".

```
  First run only            Every time
  ┌──────────┐   ┌──────────┐   ┌──────────────────────┐
  │ Language │──▶│ Consent  │──▶│ HOME (big mic)       │
  └──────────┘   └──────────┘   └──┬────────────────┬──┘
                                   │ speak          │ "My complaints"
                                   ▼                ▼
                          ┌──────────────┐   ┌──────────────┐
                          │ TALK         │   │ MY COMPLAINTS│
                          │ (all states) │   │  list        │
                          └──────┬───────┘   └──────┬───────┘
                                 ▼                  ▼
                          ┌──────────────┐   ┌──────────────┐
                          │ FILED        │──▶│ COMPLAINT    │
                          │ (number)     │   │ DETAIL       │
                          └──────────────┘   └──────────────┘
                     Settings: from a small ⚙ on Home
```

### C1. Language picker (first run; reachable later from Home)

- A grid of language tiles in their own script. Each tile speaks its name when tapped.
- A short audio line plays automatically: "Choose your language / ನಿಮ್ಮ ಭಾಷೆ ಆಯ್ಕೆ ಮಾಡಿ / अपनी भाषा चुनिए…"
- Also accepts voice: the citizen can just speak and we auto-detect the language.

### C2. Consent (first run, and whenever the phone number changes)

- Spoken + shown: "Your phone number is used only to send updates. Your voice is recorded to file the complaint. Shall we start?"
- Big ✅ / ❌. A spoken "haan / houdu / yes" works too.
- **Phone number:** in the native app, offer the device number (Android phone-number hint, no permission needed) or let the citizen speak the digits, then read them back. On mobile web, speak or type, then confirm with an SMS OTP. *Open decision: is OTP needed for the pilot? It adds friction but stops fake numbers.*
- Has a "Read privacy notice aloud" link.

### C3. Home

```
┌─────────────────────────────┐
│ ಹೇಳಿ ಸಾಕು        ಕನ್ನಡ ▾  ⚙ │
│                             │
│   "What problem do you      │
│    want to report?"   🔁    │
│                             │
│          ╭───────╮          │
│          │  🎙️   │  ← 160px │
│          ╰───────╯          │
│     Hold and speak          │
│                             │
│  ┌───────────────────────┐  │
│  │ 📋 My complaints (2)  │  │
│  └───────────────────────┘  │
│  🎧 Hands-free: off         │
│  ── Emergency? Call 112 ──  │
└─────────────────────────────┘
```

- Holding the mic goes straight into the Talk screen at the ISSUE step.
- Shows a badge if there's an unheard status update ("1 new update 🔊").
- Saying "Nanna complaint enaaytu?" on this screen jumps straight to status.

### C4. Talk (the conversation; one screen, many states)

```
┌─────────────────────────────┐
│ ← ●●●○○ Step 3 of 5    🔁   │  ← progress dots, no words needed
│ ┌─────────────────────────┐ │
│ │ Which area? Any landmark│ │  ← PromptCard (big text)
│ │ nearby, like a temple   │ │
│ │ or bus stop?            │ │
│ └─────────────────────────┘ │
│  You said:                  │
│  "Ganesha temple hatra,     │  ← TranscriptBubble (own script)
│   5th cross"           ✏️   │
│ ┌─────────────────────────┐ │
│ │ [ map with pin ]        │ │  ← contextual sheet (only in some states)
│ └─────────────────────────┘ │
│          ╭───────╮          │
│          │  🎙️   │          │
│          ╰───────╯          │
│    ✅ Yes        ❌ No       │  ← only for yes/no questions
└─────────────────────────────┘
```

State-specific sheets that appear *inside* this screen:

| State | What appears | Tap fallback |
|---|---|---|
| ISSUE | Live transcript; detected category icon pops in ("🕳️ Pothole?") | `CategoryGrid` after 3 failures |
| LOCATION | "Use my location?" permission card → mini map with pin + matched landmark + ward | `MapPinPicker` + landmark chips; "Two Ganesha temples — which one?" shows as 2 big cards |
| DETAILS | Prompt only (max 2 short questions per turn) | Chips for common answers: "1 week", "2 weeks", "1 month+" |
| PHOTO | Big 📷 button + "Skip" | — |
| DUPLICATE | "6 people already reported this. I've added your voice." + count illustration | — |
| REVIEW (check and edit) | The **written-out description** (English + Kannada, read aloud, with the citizen's own words underneath) and the **editable form**: every field has a mic button and a pencil. Ward, zone and phone are marked AUTO. Big "File complaint" button; "haan, file it" also works | Tap a field's mic = re-ask only that field; pencil = type it. Other fields stay as they are |
| HAZARD (any state) | `HazardBanner` at the top; flow continues below | One-tap call 112 |
| VOICE DOWN | Grey bar: "Voice unavailable, retrying…"; screen switches to tap mode | Full tap flow |

### C5. Filed (success)

- A large complaint number like **4821**, read out digit by digit.
- "We sent this number to you by SMS."
- Buttons: 🔊 Hear again · 📋 My complaints · 🎙️ Report another problem.
- If a second problem was mentioned during the call: "You also mentioned garbage. Shall we report that now?"
- **Never** shows a repair date.

### C6. My complaints (list)

- Each card: category pictogram, short summary in their language, status chip, 🔊 play latest update.
- Sorted: unheard updates first.
- Empty state: an illustration and "No complaints yet. Hold the mic to report one."

### C7. Complaint detail

- Vertical timeline: Filed → Assigned → In progress → Resolved. Each step has a 🔊 voice message.
- "6 people reported this" (merged count).
- **"Was it fixed?"** card when the status is *Resolved – awaiting you*: ✅ Fixed / ❌ Not fixed (voice works too). "Not fixed" reopens it and alerts the officer.
- Overdue (more than 7 days): amber "This is overdue. We've escalated it."

### C8. Settings (small, rarely used)

- Language · Phone number · Hands-free mode on/off · Hold-to-speak vs tap-to-talk · Text size · Speech speed · Privacy notice (spoken) · Delete my data.

### C10. Saathi assisted mode (for helpers filing on someone's behalf)

- A helper (volunteer, ward committee member, shopkeeper) signs in once with OTP and gets a "Saathi" badge.
- "Filing for someone else" → the citizen speaks into the helper's phone in their own language; the citizen's number gets the updates (consent is taken from the citizen, aloud).
- The helper sees a simple list of complaints they helped file, so they can tell people the status in person.
- Officers see "Filed with help from a Saathi" on the complaint.

### C9. Kiosk mode (same app, special launch flag)

- Full screen, always on, hands-free wake word, no phone number required (asks the citizen to speak one, or "no updates"), auto-reset after 60 seconds idle, big printed QR code to continue on their own phone.

---

## 6. Public website — pages

This is the "proper looking" website: it explains the service, builds trust and shows honest data. It's built with the same design tokens, a more editorial layout and server-rendered pages for speed and SEO.

| # | Page | Purpose | Key content |
|---|---|---|---|
| W1 | **Home** `/` | Explain in 5 seconds; get people to report | Hero: "Just say it." + a big **🎙️ Report a problem** button (opens C3 on mobile, a QR code on desktop). "3 ways to report": app link · WhatsApp · call (later). Live counter "1,284 complaints filed · 71% confirmed fixed". A 30-second demo video. Language switcher at the top. |
| W2 | **How it works** `/how-it-works` | Show the flow | 4 illustrated steps: speak → confirm → get a number → hear updates. Sample audio clips in Kannada, Hindi and Tamil. |
| W3 | **Report** `/talk` | The citizen app itself (C3–C7) | On desktop it works too, but suggests the phone. |
| W4 | **Track a complaint** `/track` | Status without the app | Speak or type the complaint number + OTP to the phone number. Shows the public timeline (no personal data). |
| W5 | **Ward dashboards** `/wards`, `/wards/:id` | Transparency: honest resolution data | Per ward: complaints by category, median time to fix, % confirmed fixed by citizens, a heatmap of open issues (cluster-level, never exact homes), overdue count. |
| W6 | **For officials** `/officials` | Explain the officer side and link to login | Screenshots, how routing works, how to request access. |
| W7 | **Privacy & safety** `/privacy` | Trust | Plain-language notice (also playable as audio), what we store, how long we keep it, how to delete. DPDP Act 2023 aligned. |
| W8 | **About / pilot** `/about` | Credibility | Team, pilot wards, partners, contact. |
| W9 | **Download app** `/app` | App install | Play Store link, APK QR, "No need to install — the web link works too". |

**Website layout notes**
- Max content width of 1120px, generous spacing, full-bleed illustration sections.
- The hero uses the marigold mic as the visual anchor, with an animated waveform.
- Real Bengaluru context in illustrations: autos, BMTC bus stops, temple gopurams. Use original illustrations, not stock photos.
- Everything works in Kannada, English and Hindi from day one. Other languages follow as translations come in.

---

## 7. Ward Officer Dashboard — pages

Desktop-first (≥ 1280px); usable on a tablet. English/Kannada toggle in the header.

### O1. Login
- Phone + OTP or Google/SSO for the pilot; role-based (officer, ward engineer, supervisor, admin).

### O2. Inbox (the main screen)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ ಹೇಳಿ ಸಾಕು Officer   Ward: Malleshwaram ▾   EN | ಕನ್ನಡ     🔔 3   👤 R. Rao │
├───────────────┬──────────────────────────────┬───────────────────────────┤
│ FILTERS       │ LIST  (sorted: URGENT →      │ MAP                       │
│ ☑ Open        │        report count → age)   │                           │
│ ☐ Resolved    │ ┌──────────────────────────┐ │   ● ● (clusters sized     │
│ Category ▾    │ │🔴 URGENT  Live wire down │ │      by report count)     │
│ Status ▾      │ │ 8th Main, near school    │ │                           │
│ Overdue only  │ │ 2h ago · 1 report  ⚑amber│ │   🔴 urgent pins pulse     │
│ Unverified    │ ├──────────────────────────┤ │                           │
│ location      │ │🕳️ Pothole  ×6 reports    │ │                           │
│               │ │ Ganesha temple, 5th Cross│ │                           │
│ SAVED VIEWS   │ │ 14 days · OVERDUE        │ │                           │
│ • My queue    │ └──────────────────────────┘ │                           │
│ • Overdue     │  …                           │                           │
└───────────────┴──────────────────────────────┴───────────────────────────┘
```

- Sort order: **URGENT first → duplicate count high to low → oldest first**.
- Hovering a list item highlights its pin; clicking a pin scrolls the list.
- Keyboard: `j/k` move, `enter` open, `a` assign, `p` in progress, `r` resolved.
- Live updates: new complaints appear at the top with a subtle flash, and URGENT ones also play an alert sound.

### O3. Complaint detail (right-side drawer from the Inbox, or a full page)

Sections in order:
1. **Header:** ID, category icon, URGENT tag, status, age, report count ("6 citizens reported this").
2. **Summary:** English and Kannada side by side (the officer's language first).
3. **Location:** mini map, landmark *exactly as spoken* ("Ganesha temple hatra"), ward, GPS accuracy, ✅ confirmed / ⚠️ "Location unclear, officer to verify" (amber).
4. **Details:** key–value list. **Unresolved items in amber** (e.g. "Pothole size: citizen unsure").
5. **Photo(s):** lightbox; "Photo upload failed" note if so.
6. **Evidence:** audio player + transcript. Each utterance shows the original words, the English translation and a confidence badge; clicking a line plays that bit of audio.
7. **Merged reports:** list of the other 5 reports (time, language, short summary, audio) with no phone numbers shown.
8. **Actions:** `Assigned` · `In progress` · `Resolved` (each sends the citizen a voice update in their language; a preview of the generated message is shown first). Also: reassign ward/department, merge with another complaint, mark as spam, internal note.
9. **Activity log:** who did what and when; every notification sent.

### O4. Map view
- Full-screen map, layers: open / urgent / overdue / resolved this week, ward boundary, heatmap toggle.

### O5. Escalations & overdue
- Complaints past 7 days, grouped by officer; a supervisor's view.

### O6. Analytics (pilot metrics)
- Charts for the 5 pilot targets (section 20), filterable by ward, category and language.

### O7. Team & settings
- Assign officers to wards and categories; notification preferences.

---

## 8. Admin console — pages

Internal only; can be a simple protected area of the officer app.

| Page | Purpose |
|---|---|
| A1. Wards & boundaries | Upload ward polygons (GeoJSON); map preview |
| A2. Landmark gazetteer | Landmarks per ward with coordinates and spoken aliases ("Ganesha temple", "Ganapati gudi", "ಗಣೇಶ ದೇವಸ್ಥಾನ"). This is what makes landmark-only location work. |
| A3. Categories & routing | Category → department mapping; detail questions per category |
| A4. Prompt library | All assistant lines per language, with recorded/TTS audio preview; editable without a code change |
| A5. Hazard lexicon | Danger words/phrases per language (keyword safety net) |
| A6. Flagged numbers | Spam or junk review queue |
| A7. System health | Voice provider status, error rate, latency, fallback usage |

---

## 9. The conversation engine

### 9.1 Core idea: the code owns the flow, the AI owns understanding

- A **deterministic state machine** in code decides which state we're in and when to advance. It's testable and predictable.
- The **LLM** is called once per turn to *understand*: it extracts structured fields from what was said. It never decides the flow by itself.
- A **keyword hazard check** runs *before* the LLM on every utterance, so safety never depends on the model alone.

```
 utterance (text + lang + confidence + audio ref)
        │
        ▼
 ┌─────────────────┐   hit   ┌──────────────────────────────┐
 │ Hazard keywords │───────▶ │ HAZARD: speak 112 line, red   │
 │ (all languages) │         │ banner, urgent=true, continue │
 └────────┬────────┘         └──────────────────────────────┘
          ▼
 ┌─────────────────┐
 │ LLM extractor   │  → JSON: {category?, location_text?, details{}, yes_no?,
 │ (schema-bound)  │          is_vague, hazard?, second_issue?, wants_status?,
 └────────┬────────┘          english_gloss}
          ▼
 ┌─────────────────┐
 │ State machine   │  merges fields → checks the state's "done" condition
 │                 │  → picks next prompt template → speaks it
 └─────────────────┘
```

### 9.2 States and exit conditions

| State | Exit when | Notes |
|---|---|---|
| CONSENT | yes | no → polite goodbye; nothing is stored |
| ISSUE | category set **and** description not vague | Vague ("full problem ide") → 1 clarifying question |
| LOCATION | location confirmed by the citizen | GPS → reverse geocode + nearest landmark → "Near X, Y. Correct?" No GPS → landmark matching → disambiguate if more than one match. Critical tokens with confidence < 0.8 → "Did you say 5th Cross?". Still unclear after 2 tries → `location.confirmed=false`, "Location unclear, officer to verify". |
| DETAILS | all category fields filled or marked unknown | Max 2 questions per turn; skip fields already said |
| PHOTO | photo uploaded, skipped, or failed | Failure → note `photo: "upload_failed"` |
| DUPLICATE | check done | Same category, open, within 50m → merge, speak count, jump to FILED with the existing ID |
| REVIEW | "File complaint" tapped or "haan, file it" said | Shows the editable form (see FORMS.md §6). An edit by voice or typing changes only that field, then the description is rewritten and only the changed part is read again. Disputed twice → file with "Citizen unsure, officer to verify". |
| FILED | ID spoken + SMS queued | If a second issue was queued → offer to start it |
| STATUS (global) | — | Triggered anytime by intent; looks up by phone; > 7 days unresolved → escalate + say so |

**Detail fields by category:**

| Category | Ask |
|---|---|
| Pothole/road | size (small / big / very big), since when, any accidents |
| Garbage | how many days, blocking road or drain |
| Streetlight | how many poles, pole number if visible |
| Water | leak or no supply, since when |
| Drainage | overflowing or blocked, since when |
| Fallen tree | blocking road fully or partly, any damage |
| Stray animals | which animal, how many, any bite or attack |
| Other | what, since when, who is affected |

(Drainage, tree and animal questions are **our proposal**; the spec didn't define them.)

### 9.3 Cross-cutting rules (every state)

| Rule | Behaviour |
|---|---|
| Hazard | Live wire, open manhole, tree blocking traffic, flood with people at risk, gas smell → "Please stay away and call 112 now", red banner, `urgent=true`, continue collecting |
| Empty / low confidence | "I couldn't hear clearly. Please speak close to the phone." 3 failures → tap mode |
| Silence | Repeat the prompt after 8 seconds; after 2 repeats → show tap options |
| Language drift | Different language for 2 turns in a row → "Shall I continue in Hindi?" |
| Second issue | Store it in `pending_issues[]`; finish the current one first |
| Status intent | Can interrupt any state; resume afterwards |
| Place names | Never translated; stored exactly as said (original script + transliteration) |
| No repair promises | The prompt library has no date phrases; the LLM output is checked for date words before speaking |
| Persistence | Every turn is saved server-side; the same link/session resumes at the same state |

### 9.4 LLM options for the extractor

| Option | Pros | Cons |
|---|---|---|
| **Sarvam-M / Sarvam LLM** | Indian-language native, one vendor with the voice | Check structured-output (JSON) reliability |
| **Claude (Haiku 5.5 for speed, Sonnet 5.5 for hard turns)** | Very strong at structured extraction and code-mixed reasoning; tool-use JSON schemas | Separate vendor; data leaves India (check the pilot's data-residency needs) |
| **Rule-based fallback** | Works offline, free, predictable for the demo | Brittle beyond the demo script |

**Recommendation:** Claude Haiku 5.5 (or Sarvam-M) as the extractor with a strict JSON schema, plus a rule-based fallback so the demo never breaks.

---

## 10. Voice integration — five plans

The voice layer sits behind one interface, so we can switch providers without touching screens or the engine:

```ts
interface VoiceProvider {
  startListening(opts: { lang?: string; hint?: 'free'|'yesno'|'number'|'place' }): void
  stopListening(): Promise<Utterance>        // {text, lang, confidence, words[], audioUrl}
  speak(text: string, lang: string): Promise<void>
  onPartial?(cb: (text: string) => void): void
}
```

Each plan below is a combination of **STT** (speech → text), **TTS** (text → speech) and **translation**.

---

### Plan A — Sarvam all-in (⭐ recommended primary)

| Piece | Sarvam product |
|---|---|
| STT | **Saaras v3** (now the default `/speech-to-text` model; supports 22+ Indian languages; real-time streaming over WebSocket with VAD and barge-in support) |
| Speech → English | Saaras translate mode (gives the English gloss for officers directly) |
| TTS | **Bulbul v3** (stable; 30+ voices across 10 Indian languages + English, including Kannada, Hindi and Tamil). Bulbul v4 Flash is advertised with < 250 ms to first audio; check whether it's GA. |
| Translation | Sarvam translate (Mayura / Sarvam-Translate) for the Kannada summary |
| LLM | Sarvam-M, or Claude |

```
Phone mic ─▶ our server (WebSocket relay) ─▶ Sarvam Saaras streaming
                                    ◀── partial + final text, language
         ◀── Bulbul TTS audio ◀── prompt text
```

- **Pros:** built for Indian languages and code-mixing; one vendor, one bill; Indian company (good for a city pilot and data residency); streaming supports a natural conversation.
- **Cons:** TTS covers about 11 languages, not all 22, so for the rest we show text and use a fallback voice. We need to check whether word-level **confidence scores** are returned; if not, we build confidence from other signals (see 10.7).
- **Cost:** pay per audio second and per character; check the current pricing page. Small for a pilot of 3,000 complaints.

---

### Plan B — Wispr Flow STT + Sarvam TTS (honours the original brief)

| Piece | Provider |
|---|---|
| STT | **Wispr Flow API** (official REST + WebSocket API; API keys from the Wispr developer platform; 100+ languages; filler-word cleanup) |
| TTS | Sarvam Bulbul (Wispr doesn't do speech output) |
| Translation / LLM | Sarvam translate + Claude/Sarvam-M |

- **Pros:** matches the pitch ("Wispr Flow handles the voice pipeline"); excellent cleanup of fillers and self-corrections; good for code-mixed dictation.
- **Cons:** built for dictation, not conversation turn-taking. Its Indic accuracy versus Sarvam is unproven for street audio. We need to check whether it returns per-utterance language and confidence. The browser's MediaRecorder gives `.webm` audio, which may need converting. Two vendors.
- **Use:** run A and B side by side during testing and pick per language based on measured accuracy.

---

### Plan C — Bhashini (Government of India) for widest language coverage

| Piece | Provider |
|---|---|
| STT / TTS / translation | **Bhashini** (MeitY): ASR, MT and TTS models via the Dhruva API; WebSocket streaming ASR; requires registration for an API key + user ID |

- **Pros:** the government's own stack, a natural fit for a city grievance system; aims to cover all scheduled languages; may be free for public-sector use.
- **Cons:** the developer experience and uptime have been less predictable; voice quality varies by language; its ASR examples use 8 kHz (phone) audio. Still need to confirm the exact language list for ASR and TTS.
- **Use:** fallback for languages Sarvam's TTS doesn't cover, and the long-term option if the city wants a sovereign stack.

---

### Plan D — On-device / browser only (offline-friendly, zero cost)

| Piece | Provider |
|---|---|
| STT | Browser Web Speech API (Chrome on Android uses Google's speech service) or Android `SpeechRecognizer` in the native app |
| TTS | Browser `speechSynthesis` / Android TTS (Google voices for Kannada, Hindi and Tamil exist on most Androids) |
| LLM | Rule-based extractor |

- **Pros:** free, no keys, very fast to build; good for demoing in a room with bad internet.
- **Cons:** inconsistent across phones; no audio capture for officers (we'd record in parallel); weak code-mixing; Web Speech sends audio to Google anyway, so it isn't truly private; iOS Safari support is limited.
- **Use:** an emergency fallback when cloud voice is down, and a developer mode.

---

### Plan E — Simulated voice mode (testing tool and outage fallback)

- A dropdown of the 3 personas; each turn "plays" a pre-recorded or TTS audio clip and injects the scripted transcript (with realistic confidence values, including a few low ones to show re-asking).
- It runs the **real** state machine, hazard check, duplicate merge and dashboard updates; only the microphone is faked.
- Also a "type instead" text box for testing any sentence.
- **Use:** for automated tests (golden conversations in CI), training Saathi helpers and officers, and showing the product to partners. Hidden from citizens; available only to staff accounts.

---

### 10.6 Recommended combination

```
                 ┌──────────── per-language routing table ─────────────┐
 Kannada, Hindi, │ STT: Sarvam Saaras v3 (stream)   TTS: Sarvam Bulbul │
 Tamil, Telugu…  │                                                     │
 (Sarvam TTS     │ A/B test: Wispr Flow STT for EN/KN code-mix         │
  languages)     │                                                     │
 Other scheduled │ STT: Sarvam Saaras v3   TTS: Bhashini (if available)│
 languages       │                         else text + replay only     │
 Cloud down      │ Plan D (device STT/TTS) → then tap mode             │
 Tests/training  │ Plan E (simulated)                                  │
                 └─────────────────────────────────────────────────────┘
```

### 10.7 Confidence handling (whatever the provider)

The spec relies on a 0.8 confidence threshold. Not every API gives a reliable per-word score, so we compute **our own confidence** for critical fields:

1. The provider's confidence score, if returned.
2. Whether the place matches the gazetteer (fuzzy match score against known landmarks and roads).
3. A second opinion: run the critical span through a second STT (or the translate mode) and check they agree.
4. LLM self-rating of ambiguity for numbers and road names.

If any signal for a road name, cross/main number or complaint ID is below threshold → "Did you say 5th Cross?"

### 10.8 Audio pipeline details

| Concern | Approach |
|---|---|
| Noise | Browser `noiseSuppression` + `echoCancellation` constraints; RNNoise (WASM) on weak phones; hold-to-speak avoids picking up the horn after you finish |
| End of speech | VAD (Sarvam streaming VAD, or Silero VAD in the browser) for tap-to-talk and hands-free |
| Barge-in | If the citizen starts speaking while TTS plays, stop the TTS and listen |
| Latency target | Speech end → first spoken audio of the reply **< 1.5 s**. Stream STT, start TTS on the first sentence, and cache fixed prompts as pre-generated audio files. |
| Pre-generated audio | All fixed prompts (about 60 lines × languages) are rendered once with TTS and served as static files: instant, free, and work offline |
| Storage | Original audio per utterance (Opus, 16 kHz, about 10 KB/s) kept for officer review, with a retention limit |

### 10.9 Later channels (same engine, different pipes)

| Channel | Plumbing | Notes |
|---|---|---|
| WhatsApp voice notes | WhatsApp Business Cloud API (Meta) or a BSP like Gupshup/Interakt → webhook → engine; reply with TTS audio + text | Turn-based by nature; great reach |
| Phone call / IVR (feature phones) | Exotel / Plivo / Twilio India number → media stream WebSocket → Sarvam streaming STT/TTS (8 kHz) | Toll-free numbers need telecom paperwork; budget for it |
| SMS | MSG91 / Exotel / Twilio | **India requires DLT registration** of sender ID and templates before sending; start early (it can take weeks) |

---

## 11. Wake word / hands-free mode

**How it works:** a tiny on-device model listens only for the wake phrase. No audio leaves the device until it fires. After waking, the conversation continues without the wake word; after about 10 seconds of silence, or the citizen saying "stop / saaku", it goes back to sleep.

| Option | Platform | Notes |
|---|---|---|
| **Picovoice Porcupine** | Web (WASM), Android, iOS | Custom phrase from their console; free tier needs an AccessKey; check whether it supports a Kannada phrase |
| **openWakeWord** | Python/ONNX; can run in the browser via onnxruntime-web, or Android via ONNX | Open source; train on synthetic TTS clips of "Heli Saaku" (Sarvam/Bulbul voices in many accents) plus street-noise augmentation |
| Android native `SpeechRecognizer` loop | Android | Avoid: battery drain, sends audio to the cloud |

**Where it runs:**
- **Kiosk mode:** always on (screen on, plugged in). This is the main use.
- **Native Android app:** a foreground service with a visible notification ("Heli Saaku is listening for its name"), off by default.
- **Mobile web:** only while the page is open and the screen is on.
- **iOS:** only while the app is in the foreground (Apple's restrictions).

**Wake phrase caution:** "saaku" means "enough" in Kannada, so test for false wakes. Alternatives: "Namaste Heli Saaku" or "Heli Saaku Sahaya". Always show a glowing indicator + sound on wake, and a mute switch.

---

## 12. Technical architecture

### 12.1 Recommended stack

| Layer | Choice | Why |
|---|---|---|
| Language | **TypeScript everywhere** | One set of types shared by the engine, web, app and backend |
| Repo | Monorepo (pnpm + Turborepo) | `apps/web`, `apps/mobile`, `apps/api`, `packages/engine`, `packages/ui`, `packages/voice` |
| Website + officer dashboard + citizen PWA | **Next.js** (App Router) + Tailwind + Radix/shadcn | Server-rendered public pages, fast; the PWA for citizens |
| Mobile app | **Expo (React Native)** | Native mic, push notifications, Android foreground service for the wake word, offline queue; one codebase for Android + iOS |
| Shared UI | Tokens shared; components written twice (web + RN) or via **Tamagui / NativeWind** to share | |
| Backend API | **Node (Fastify) + WebSocket** | Relays voice streams to Sarvam/Wispr; runs the engine |
| Database | **Postgres + PostGIS** (Supabase or Neon) | PostGIS does the 50m duplicate check and ward lookup in one query |
| Session state | Redis (Upstash) | Live conversation state, resumable |
| Files | S3-compatible (Supabase Storage / Cloudflare R2) | Audio + photos, signed URLs |
| Maps | **MapLibre GL** + OpenStreetMap tiles (or MapTiler/Ola Maps for India-specific tiles) | Free and open; Ola Maps/MapmyIndia have better Indian addresses |
| Geocoding | Own landmark gazetteer first → Ola Maps / MapmyIndia / Nominatim fallback | Landmarks matter more than street addresses here |
| Jobs | BullMQ or Supabase cron | 7-day escalation, SMS retries, "was it fixed?" follow-ups |
| Hosting | Vercel (web) + Fly.io/Render in Mumbai/Chennai region (API) | Low latency for India |

**This is the chosen stack** (full product). The alternative below is listed only for comparison.

### 12.2 Alternative considered: faster, smaller build (rejected for the full product)

| Layer | Choice |
|---|---|
| App | One **Next.js** app (PWA) containing the citizen screens, officer dashboard and website |
| Mobile | **Capacitor** wraps the same PWA into an Android APK in a day (native mic + push via plugins) |
| Backend | Next.js API routes + Supabase (Postgres/PostGIS/storage/realtime) |
| Realtime dashboard | Supabase Realtime |

**Trade-off:** Capacitor is much faster to ship but a weaker native experience: the background wake word, reliable offline queue and push are harder. Because we're building the full product, we go with **12.1 (Expo + Next.js + Fastify + PostGIS)**.

### 12.3 Request flow for one turn

```
Citizen app ──(WebSocket: audio chunks)──▶ API voice relay ──▶ STT provider
     ▲                                          │ final text + lang + conf
     │                                          ▼
     │                                   Hazard check → LLM extract → State machine
     │                                          │ next prompt (text)
     │                                          ▼
     └──(prompt text + audio URL/stream)── TTS (or cached audio)
                                                │
                                   Postgres (turn saved) ──realtime──▶ Officer Dashboard
```

---

## 13. Data model

### 13.1 Complaint record (matches the spec)

```json
{
  "id": "4821",
  "language": "kn",
  "category": "pothole",
  "description_english": "Large pothole causing bike accidents, present for two weeks.",
  "description_kannada": "ದೊಡ್ಡ ಗುಂಡಿ, ಎರಡು ವಾರದಿಂದ ಇದೆ, ಬೈಕ್ ಅಪಘಾತಗಳಾಗುತ್ತಿವೆ.",
  "original_words": "Road alli dodda pothole ide, two weeks aaytu, bike accident aagtide",
  "location": {
    "gps": { "lat": 13.0035, "lng": 77.5710, "accuracy_m": 12 },
    "landmark": "Ganesha temple, 5th Cross",
    "landmark_as_spoken": "Ganesha temple hatra, 5th cross",
    "ward": "DEMO-W1 Malleshwaram",
    "confirmed": true
  },
  "details": { "size": "big", "since": "2 weeks", "accidents": "yes, bikes" },
  "photo": { "url": "…", "status": "uploaded" },
  "duplicate_count": 6,
  "merged_report_ids": ["r_101", "r_102"],
  "urgent": false,
  "hazard_type": null,
  "status": "assigned",
  "unresolved": ["pothole exact size: citizen unsure"],
  "transcript": [
    { "original": "Road alli dodda pothole ide…", "english": "There's a big pothole on the road…",
      "audio": "s3://…/u1.opus", "confidence": 0.91, "lang": "kn-en" }
  ],
  "created_at": "2026-11-27T09:12:00+05:30",
  "escalated_at": null,
  "citizen_confirmed_fixed": null
}
```

Additions beyond the spec (proposed): `description_kannada`, `landmark_as_spoken`, `merged_report_ids`, `hazard_type`, `escalated_at`, `citizen_confirmed_fixed`.

### 13.2 Tables

| Table | Key fields |
|---|---|
| `citizens` | id, phone_hash, phone_encrypted, language, consent_at, flagged |
| `sessions` | id, citizen_id, state, pending_issues, failures, channel (app/web/whatsapp/ivr), updated_at |
| `reports` | one row per citizen report (including merged ones): id, complaint_id, citizen_id, transcript, audio |
| `complaints` | the canonical record above; `geom` (PostGIS point) |
| `wards` | id, name, `geom` (polygon), department contacts |
| `landmarks` | id, ward_id, name, aliases[], `geom`, type (temple/bus stop/school…) |
| `status_events` | complaint_id, from, to, by_officer, message_text, message_audio, sent_at |
| `notifications` | citizen_id, complaint_id, channel (sms/push/voice), status, heard_at |
| `officers` | id, name, role, wards[] |

**Duplicate check (PostGIS):** open complaints with the same category where `ST_DWithin(geom, :point, 50)` is true. If several match, pick the nearest.

---

### 13.3 Government form filling
One voice conversation fills the complete complaint form of every relevant government system (Sahaaya, Karnataka iPGRS, CPGRAMS, city PGR on DIGIT, Swachhata). Each portal's form is stored as a schema; every field is filled automatically, understood from the conversation (LLM with structured outputs, constrained to the official dropdown values, or rules when no key is set), asked once, or flagged "officer to verify". We never log in, fill OTPs or solve captchas on government portals: a person files it (assisted filing) or an official API does. Full design: [FORMS.md](FORMS.md).

## 14. API surface

| Method | Path | Purpose |
|---|---|---|
| WS | `/v1/talk` | Live conversation: audio in, prompts + events out |
| POST | `/v1/sessions` | Start/resume session (returns current state) |
| POST | `/v1/sessions/:id/turn` | Text turn (simulated mode, tap fallback, WhatsApp) |
| POST | `/v1/sessions/:id/photo` | Upload photo |
| GET | `/v1/me/complaints` | Citizen's complaints (by verified phone) |
| POST | `/v1/complaints/:id/confirm-fixed` | Citizen yes/no |
| GET | `/v1/officer/complaints` | Inbox with filters + sort |
| GET | `/v1/officer/complaints/:id` | Full detail |
| POST | `/v1/officer/complaints/:id/status` | Assigned / In progress / Resolved → triggers the voice update |
| POST | `/v1/officer/complaints/:id/merge` | Manual merge |
| GET | `/v1/public/wards/:id/stats` | Public transparency data (aggregated only) |
| POST | `/v1/integrations/grievance/export` | Push to the city's grievance system (adapter) |

**City grievance integration:** the pitch says we file into the city's existing system rather than a parallel one. We need to find out what that system exposes (API, email gateway or CSV/bulk upload). Until then: an adapter interface + CSV/JSON export.

---

## 15. Notifications and status updates

1. The officer clicks **Resolved**.
2. The engine generates a short message in the citizen's language from a template ("Your complaint 4821 about the pothole near Ganesha temple has been marked fixed. Was it fixed? Say yes or no.") → TTS → audio file.
3. Delivery order: **push notification** (app) → **SMS** with a link that plays the audio → (later) WhatsApp voice note → (later) an outbound IVR call.
4. Status becomes `resolved_awaiting_citizen`. Citizen ✅ → `closed`. ❌ → `reopened` + officer alert. No answer in 3 days → one reminder; then `closed_unconfirmed` (shown separately in stats, so the data stays honest).
5. **Escalation job** (hourly): open for more than 7 days → `escalated`, supervisor notified, citizen told "This is overdue. I've escalated it."

---

## 16. Privacy, safety and abuse

| Area | Plan |
|---|---|
| Law | Align with India's **DPDP Act 2023**: explicit consent, purpose limitation (updates only), deletion on request, a named grievance officer |
| Phone numbers | Stored encrypted + hashed; **never** shown to officers or the public; officers contact citizens only through the system |
| Audio | Kept for N days after closure (propose 90), then deleted; the transcript is kept without the phone link |
| Public data | Ward stats aggregated; map clusters snapped to about 50m grid; no free-text from citizens on public pages |
| Hazards | Keyword lexicon + LLM; we **always** tell the citizen to call 112; we don't claim to dispatch emergency services |
| Abuse | Rate limit per number (e.g. 5/day); repeated junk → flagged for review (not auto-banned); officers can mark spam |
| Security | OTP for the officer login, role-based access, audit log, signed media URLs, all data in an India region |

---

## 17. Demo data

This seed data is for **development, automated tests, staging and training** only. Production uses the official ward boundaries (from the city / Greater Bengaluru Authority open data) and a landmark gazetteer collected in the field for each launch ward.

**2 test wards:** Malleshwaram (DEMO-W1) and Rajajinagar (DEMO-W2), using simplified boundary polygons clearly labelled as *test* (not official ward numbers). About 15 landmarks each, including **two Ganesha temples** in W1 to demo disambiguation.

**3 citizens:**

| Persona | Language | Story the demo shows |
|---|---|---|
| Raju, auto driver | Kannada–English code-mix | Pothole: "Road alli dodda pothole ide, two weeks aaytu, bike accident aagtide" → GPS → duplicate found → "6 people already reported this. I've added your voice." |
| Sunita, migrant worker | Hindi | Garbage, landmark only: "Bus stand ke saamne, mandir ke paas" → two matches → disambiguation → confirmed → filed |
| Kamala amma, elderly resident | Tamil | Fallen live wire → **hazard override** at the first sentence → red banner + 112 → URGENT at the top of the officer dashboard |

**10 seeded complaints** across both wards: the 5 existing pothole reports at the same spot (for the merge), garbage, streetlights, a water leak, a fallen tree, one overdue at 9 days (to show escalation), and one resolved awaiting citizen confirmation.

---

## 18. Build roadmap

The goal is the complete product (everything in this plan), built in order so real people can use each part as soon as it's safe. Time estimates assume a small team of 3–4 engineers + 1 designer.

### Phase 0 — Foundations and field research (weeks 1–3, in parallel)
- **Talk to real users:** 20+ interviews (auto drivers, vendors, migrant workers, elderly residents) and a shadowing week with ward officers. Record how people actually describe problems and places. This audio becomes test data.
- **City partnership:** agree on access to the grievance system (API or bulk upload), department routing rules and the named officers for the launch wards.
- **Paperwork that takes weeks:** SMS DLT registration, WhatsApp Business verification, toll-free number, Play Store developer account, data-processing agreements with voice vendors.
- **Field data:** official ward boundaries + landmark gazetteer walk for the 2 launch wards.
- Monorepo, CI, design tokens, fonts, component library; high-fidelity designs tested with users on paper/Figma.

### Phase 1 — Core product (weeks 3–10)
1. Conversation engine + hazard check + golden-conversation tests (text turns first)
2. Voice layer: Sarvam STT/TTS (Plan A) + pre-generated prompt audio; Wispr Flow (Plan B) behind the same interface for A/B testing
3. Citizen screens C1–C8 on the PWA **and** the Expo Android app (push, offline queue)
4. Phone verification (OTP), SMS, "Was it fixed?" loop, 7-day escalation job
5. Officer Dashboard O1–O7 with realtime updates and status → voice updates
6. City grievance system adapter (two-way status sync)
7. Admin console A1–A7
8. Public website W1–W9 with ward transparency dashboards
9. Security review, DPDP compliance check, load test, accessibility audit

### Phase 2 — Reach everyone (weeks 8–14, overlapping)
- WhatsApp voice notes
- IVR phone line for feature phones (8 kHz audio path)
- Assisted mode for **Saathi helpers** + kiosk mode with wake word
- iOS app
- More languages: Sarvam STT for all supported languages; Bhashini TTS where Sarvam has none (Plan C)

### Phase 3 — Launch in 2 wards (3 months)
- Soft launch with 50 invited users → full launch in both wards
- On-ground awareness: posters with the number/QR at bus stops, temples, markets, auto stands; Saathi helper training
- Weekly reviews of the metrics in section 20 with ward officers; fix prompts, landmarks and routing from real failures
- Public ward dashboards go live

### Phase 4 — Scale
- Add wards in batches (each needs a gazetteer + officer onboarding)
- City-wide rollout across all wards once the pilot targets are met

---

## 19. Testing plan

| Type | What |
|---|---|
| Engine unit tests | Every state transition, every cross-cutting rule (hazard in each state, 3 failures, 2 disputes, language drift, second issue, silence) |
| Golden conversations | 30+ scripted dialogues per language (including the 3 personas) run through simulated mode in CI |
| Voice accuracy | Record 50 real clips per language in real conditions (traffic, rain, auto engine running); measure word error rate per provider (Sarvam vs Wispr vs Bhashini); choose per language |
| Usability | 5 users per persona type, observed, no help given; measure time to file and the drop-off point |
| Device | Cheap Android (2 GB RAM), slow 3G throttling, Chrome + Samsung Internet + iOS Safari |
| Accessibility | Screen reader pass, 200% font, colour-blind simulation |
| Load | 750 complaints/day city-wide is small; test 50 concurrent voice sessions |

---

## 20. Pilot metrics — how we measure

| Target | How it's measured in the product |
|---|---|
| ≥ 30% first-time filers | Ask during consent (one voice question: "Have you ever filed a complaint before?") + match against city data if shared |
| ≥ 80% completion, median < 90 s | Session funnel events (consent → issue → … → filed) with timestamps |
| ≥ 90% correct category + ward | Officer confirms or corrects on first open (one click) |
| ≥ 40% fewer duplicate tickets | Merged reports ÷ total reports, compared with the ward's baseline duplicate rate |
| ≥ 70% confirmed fixed | `closed` (citizen yes) ÷ all resolved |

---

## 21. Risks and open questions

| Risk | Mitigation |
|---|---|
| Voice accuracy on noisy streets | Hold-to-speak, noise suppression, re-ask, tap fallback, measure per provider |
| Wispr Flow is a dictation product, not built for conversation | Treat it as one option behind the interface; Sarvam is the primary |
| TTS doesn't cover all 22 languages | Text + replay for those; Bhashini; pre-recorded human audio for key prompts |
| No usable ward/landmark data | Build the gazetteer manually for 2 pilot wards (a few days of fieldwork + OSM) |
| City grievance API unknown | Adapter + export; get the officials' process early |
| SMS DLT delay | Register in week 1; push + in-app inbox meanwhile |
| "More voices, no repairs" (from the pitch) | Honest public stats, escalation, citizen-confirmed closure |
| False wake / mic privacy fears | On-device wake word, visible indicator, off by default except kiosks |
| LLM mistakes | Schema-bound output, deterministic flow, keyword hazard net, citizen checks and edits the form before filing |

---

## 22. Decisions needed from you

| # | Decision | Options | My suggestion |
|---|---|---|---|
| 1 | Scope | ✅ **Decided: complete product, not a demo** | — |
| 2 | Mobile app tech | Expo (true native) / Capacitor | Expo (decided by scope) |
| 3 | Primary voice | Plan A Sarvam / Plan B Wispr / both A/B | Sarvam primary, Wispr A/B tested per language |
| 4 | LLM | Claude / Sarvam-M / rule-based only | Claude Haiku 5.5 (or Sarvam-M if data must stay in India) + rule-based fallback |
| 5 | Phone verification | OTP / no OTP | OTP once per device, then remembered |
| 6 | Wake word | Skip / kiosk only / kiosk + Android app | Kiosk + optional Android hands-free (off by default) |
| 7 | Maps | OSM / Ola Maps / MapmyIndia | Evaluate Ola Maps and MapmyIndia on Bengaluru landmarks; OSM as fallback |
| 7b | City partner | Which department / officials will receive complaints? | Needed before Phase 1 ends; this decides whether complaints actually get fixed |
| 8 | API keys available | Sarvam? Wispr Flow? Anthropic? Picovoice? | — tell me which you have |
| 9 | Deadline + demo format | — | — |

---

### Sources checked for voice providers (Nov 2026)
- Sarvam AI docs: [models](https://docs.sarvam.ai/api-reference-docs/getting-started/models), [changelog](https://docs.sarvam.ai/api/changelog), [TTS product page](https://sarvam.ai/apis/text-to-speech)
- Wispr Flow: [API docs](https://api-docs.wisprflow.ai/), [WebSocket API](https://api-docs.wisprflow.ai/websocket_api), [developers](https://wisprflow.ai/developers)
- Bhashini: [WebSocket ASR API (community docs)](https://dibd-bhashini.gitbook.io/bhashini-apis/websocket-asr-api), [API examples](https://github.com/bhashini-ai/bhashini-api-examples)

Language counts and model versions differ between pages of these docs. Re-check pricing, languages and confidence-score support before committing.
