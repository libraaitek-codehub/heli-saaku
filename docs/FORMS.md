# Government complaint forms, filled by voice

Research + design · 27 Nov 2026 · Heli Saaku

**The problem:** to complain today, a citizen must register, log in with an OTP or password, solve a captcha, and work through a chain of dropdowns (department → sub-department → service → category → sub-category → district → ward…), then type a description, often in English.

**Our answer:** the citizen just **talks**. Heli Saaku fills **every field of every government form** from the conversation, asks only for what it can't work out, reads it back, and hands the city a complete form.

---

## Contents
1. [What the real forms ask for](#1-what-the-real-forms-ask-for)
2. [How Heli Saaku fills them: the "form pack"](#2-how-heli-saaku-fills-them-the-form-pack)
3. [Field-by-field: who fills what](#3-field-by-field-who-fills-what)
4. [The LLM step](#4-the-llm-step)
5. [Getting the form into the government system](#5-getting-the-form-into-the-government-system)
6. [What the citizen and officer see](#6-what-the-citizen-and-officer-see)
7. [Prototype scope](#7-prototype-scope)
8. [What I could and couldn't verify](#8-what-i-could-and-couldnt-verify)

---

## 1. What the real forms ask for

### 1.1 CPGRAMS (Government of India, pgportal.gov.in)
Read from the live public pages and the official NIC user manual.
- **You must register first.** Lodging needs a registered account ("Grievance can now be lodged only by registered users").
- **Registration form (11 fields + captcha):** Name, Gender (Male/Female/Transgender), Address, Country, State, District (depends on State), Pincode, Mobile number, Phone number, E-mail address, Security Code (captcha).
- **Login:** Mobile/Email/Username + Password + Security code (captcha), or Login with OTP.
- **Then the grievance form** (read live while signed in, 28 Nov 2026; nothing was filled in or submitted):
  1. **Terms page:** tick "my grievance is not RTI / court / religious / a government employee's service matter", then Submit.
  2. **Choose the organisation:** a grid of about 15 ministry tiles plus a "More…" dropdown with 83 more. A city or state problem goes under **"State Governments/Others"**, which is hidden in that dropdown.
  3. **Grievance Registration Form**, one long page:
     - *Personal and communication details* (pre-filled from the profile, editable): Name, Gender (Male/Female/Transgender), Country, State, District, Address, Pincode, Email, Mobile, Phone, **Are you an ex-serviceman?**, **Are you a senior citizen?**
     - *Grievance details:* Concerned authority (State Government / Not listed), Ministry/Department/State Government, Subordinate Department/Office, **Grievance Description: max 4,000 characters, English letters, numbers and a few symbols only. Kannada, Hindi or Tamil script is not accepted**, Reference number and date of an earlier complaint (optional), attachment (**PDF only, up to 4 MB**; a photo must be turned into a PDF).
     - **Security code (captcha)** + "I hereby state that the facts mentioned above are true…" + Submit.
  - **No mic on the form itself.** Beside it: **"Samadhan Didi · बोल कर शिकायत दर्ज करें / Speak your Grievance · CPGRAMS AI Chatbot"**, a separate site (cpgramsaichatbot.com) that opens from the signed-in session. The sign-in page says it lets a grievance be "lodged just by voice", with "22 Eighth Schedule languages". **Tried on 28 Nov 2026** (typed, because the browser pane blocks the mic; stopped before "Submit Grievance", then cleared with New Chat, so nothing was filed). Test input: *"Road alli dodda pothole ide, two weeks aaytu, bike accident aagtide. Ganesha temple hatra, 5th cross, Malleshwaram, Bengaluru"*. What happened:
  - It said "Detected language is English" (it was Kannada-English mix) and, in ~15 s, explained in a paragraph that roads are a **state** matter and tagged it **Karnataka (GOVKN)**. It also played the answer as audio (25 s).
  - Then it offered **"Submit Grievance"** straight away, with **the raw sentence as the grievance text**, unchanged. It asked **no questions**: not which Ganesha temple, not the ward, not for a photo, no read-back, no editable form.
  - It routes to a **state**, not to the city's ward engineer; the citizen can't see which Karnataka office gets it.
  - Its welcome screen offers English, Hindi, Punjabi, Tamil (and more in a carousel).
  - **8 more tests, same day** (typed; nothing submitted; each cleared with New Chat):

    | # | What we sent | What Samadhan Didi did | Heli Saaku instead |
    |---|---|---|---|
    | 1 | Live wire on the road, children nearby (Hindi in Latin letters) | Asked "which state?", then a 34 s explanation and Submit. **No "stay away / call 112", no urgent flag** | Hazard override: "Stay away, call 112", filed URGENT, top of the officer's list |
    | 2 | Garbage not collected for a week (Tamil script) | Detected Tamil, **switched the whole screen to Tamil**, asked "which state?" | Same language switch, then asks where |
    | 3 | "Lots of problems in our area, nobody comes" (Kannada script) | Replied in Kannada asking what kind of problem. **Good** | Same: one clarifying question |
    | 4 | "What happened to my complaint from last month?" (Hindi in Latin letters) | Asked for the registration number, even though the user was signed in | Looks it up by phone number |
    | 5 | Streetlight + garbage + pothole near a school, in one message | **Merged all three into one grievance**; never asked which road or which school | Files the first, then "You also said garbage. Shall we do that next?" |
    | 6 | Train ticket refund (central) | **Showed a proper mini-form**: Railway zone/office dropdown + PNR. Deep for central ministries | Not our scope |
    | 7 | No water in Rajajinagar, then "sorry, Malleshwaram, 6 days not 4" | Once the Submit card appeared, **the chat stopped taking messages**; the correction was lost. Only Submit (wrong details) or New Chat | Editable form: change only that field, by voice or typing |
    | 8 | Off-topic (CM name, weather) | Politely refused, stayed on topic | Same |

    Other things noticed: in Kannada mode the message box **transliterates** Latin typing into Kannada script; Kannada-English or Hindi-English in Latin letters is always reported as "English"; every reply is also played as audio (5–36 s); it never asked for a location, a landmark, a photo or a ward for any city problem; and the grievance text is always the citizen's raw sentence.
  - **Our difference, in one line:** Samadhan Didi classifies and forwards your sentence; Heli Saaku has a conversation, finds the exact place and ward, writes the complaint out properly, lets you check and edit it, and puts it on the right ward officer's desk.
- **After:** a registration number (shown in the manual like `DHRES/E/2019/00042`), status check needing that number + a grievance password, feedback rating on closure, an appeal within 30 days if rated "Poor". Email complaints are not accepted.
- **Total before a citizen even reaches the complaint:** 11 fields, 2 captchas, 1 password or OTP.

### 1.2 Karnataka iPGRS, now "Praja Seva" (helpline 1902)
**Checked on the live form on 28 Nov 2026** ([ipgrs.karnataka.gov.in → File a Grievance](https://ipgrs.karnataka.gov.in/Citizens/GrievanceSelfService)). The department is now called **Praja Seva**. The home page showed 5,75,237 grievances in total, 5,25,317 disposed and 65.73% handled on time.

**No login is needed to start.** The form is a 3-step wizard; the OTP comes only at step 3.

**Step 1 · Grievance & Location**
| Field | Rules |
|---|---|
| Describe what happened, in your own words * | **At least 25 words, at most 250.** Only English or Kannada letters, numbers, spaces, commas and full stops. Tips on the page: exact place (street, landmark, door number), since when, no Aadhaar/bank/card numbers. **Has a mic button** (the browser's own speech recognition, Kannada `kn-IN` or English `en-IN`) |
| Upload attachment | Optional. PDF, PNG, JPG; 30 MB total. "A photo of the problem helps the officer act faster." |
| Pin it on the map | "Use my current location", a place search, or drag the pin (OpenStreetMap) |
| District * → Taluk * → Village / Gram Panchayat | Dropdowns, 31 districts (Bengaluru Urban is one) |
| Pincode | 6 digits |
| Address * | Text, with a mic |

**Step 2 · Grievance Classification**
- **The portal now has its own AI suggestion.** When the citizen presses Next on step 1, the description is sent to the server (`/GrievanceFiling/Summary`, about 5–10 s), and a box says *"Suggested from your description… Filled in below. Please check it and change any box that is not right."* If it fails, the dropdowns stay empty and the citizen picks by hand. The same feature is used by the call centre, kiosk, QR-code and Seva Sindhu pages.
- "Search for a grievance" (one search box across departments and services), or the chain: **Department (40) → Line Department → Service Name → Grievance → Grievance Category → Grievance Sub Category**, then **Choose Officer \***.
- GSC No (Sakala service number, optional) with "Get Sakala Status".

**Step 3 · Complainant Details**
- Register anonymously? Yes / No ("Your name and mobile number will be hidden from everyone who views this grievance").
- Mobile Number * → Send OTP → OTP (5 digits) → Verify; Confirm Mobile Number *.
- Name *, Gender * (Male / Female / Other), Father/Spouse Name *.
- Submit Grievance. Afterwards a grievance ID on screen and by SMS.

**What this means for us:** the portal already helps a little (a Kannada/English mic, an AI department suggestion). It is still a **typed, 3-step form**: the citizen must write 25+ words on their own, choose district and taluk, check up to 7 dropdowns, enter an OTP and give a father's or spouse's name. It cannot ask questions back, has no Hindi or Tamil, and gives no read-back. Heli Saaku does the asking, writes the 25+ word description from the answers (§4.3a), and fills every field. **Don't say "iPGRS has no AI"; say "iPGRS suggests a department after you've written it all yourself. We do the writing too, by conversation."**

### 1.3 BBMP / GBA Sahaaya 2.0 (Bengaluru)
From the fields recorded in real Sahaaya complaints (1.23 million, see GOV_FIELDS.md):
- Category → Sub Category (32 categories, 207 sub-categories), Description, Address, Zone, Ward, Image, plus the complainant's name and mobile.
- Channels: helpline, Namma Bengaluru app, WhatsApp, BSWML control room… **36% of complaints come by phone, where a staff member fills this form for the caller.**

### 1.4 eGov DIGIT "PGR" (open source, used by many Indian cities)
Read from the open-source code ([egovernments/Citizen-Complaint-Resolution-System](https://github.com/egovernments/Citizen-Complaint-Resolution-System), MIT licence). This is the most useful one: **a real government complaint system with a published API.**
- **Complaint type list ("ServiceDefs"):** each type has `serviceCode`, `name`, `keywords`, `menuPath` (group), `department`, `slaHours`. Example: `NoWaterSupply`, "NO WATER SUPPLY", keywords "water, no water supply", 72 hours.
- **Complaint record:** `serviceCode`, `description` (up to 4,000 characters), `source` (channel), `citizen` (name, mobile), `rating`, status.
- **Address:** `doorNo`, `plotNo`, `buildingName`, `street`, **`landmark`**, `locality` (a code from the city's boundary list), `city`, `district`, `region`, `state`, `country`, `pincode`, `latitude`, `longitude`.
- **Documents:** photos (`documentType`, `fileStoreId`).
- **API:** `POST …/pgr-services/v2/request/_create` with the complaint + `workflow.action = "APPLY"`; search, update and count endpoints too.

**Complaint types (checked 28 Nov 2026)** from eGov's reference data ([egov-mdms-data](https://github.com/egovernments/egov-mdms-data), `data/pb/RAINMAKER-PGR/ServiceDefs.json`): 32 types, 31 active, each with a 336-hour deadline in the reference data. Heli Saaku's mapping: pothole → `DamagedRoad`, garbage → `GarbageNeedsTobeCleared`, streetlight → `StreetLightNotWorking`, drain → `OverflowingOrBlockedDrain`, water → `NoWaterSupply`, open manhole → `ManholeCoverMissingOrDamaged`, stray dogs → `StrayAnimals`, fallen tree → `CuttingOrTrimmingOfTreeRequired` (officer checks), live wire → `Others` (officer checks; there is no electrical-danger type). Each city can change this list, so the officer confirms the type before sending.

### 1.5 Swachhata-MoHUA (sanitation, ~4,000 cities)
- Photo first → about 17 categories → GPS from the photo + a typed landmark. A deadline per category (e.g. garbage dump 12 h, dead animal 48 h).

### 1.6 Summary: what a citizen faces today

| Portal | Before the complaint | Dropdowns | Typing | Language |
|---|---|---|---|---|
| CPGRAMS | Register (11 fields) + captcha + password/OTP + captcha, then terms | ~98 organisations → authority → department → office | Description in **English script only**, max 4,000 chars; photo must be a PDF | Form: English/Hindi UI; separate voice chatbot claims 22 languages |
| iPGRS (Praja Seva) | Nothing until step 3, then mobile + OTP + name, gender, father/spouse name | Up to 7 (AI may pre-fill) + district, taluk, village | 25+ word description, address | Kannada/English (mic for both) |
| Sahaaya | App/OTP or a phone call | Category → sub-category, ward | Description, address | Kannada/English |
| DIGIT PGR cities | OTP login | Type → sub-type, locality | Description, landmark | Varies |

**For an auto driver or an elderly resident, each row is a wall.** Every field above is something Heli Saaku can fill.

---

## 2. How Heli Saaku fills them: the "form pack"

```
Conversation (voice, any language)
      │
      ▼
ONE master complaint record (our data model, PLAN.md §13)
      │
      ├──► Sahaaya form         (category, sub-category, ward, zone, address, description, photo…)
      ├──► iPGRS form           (3-step wizard: 25+ word description, district/taluk, 6-dropdown chain + officer, OTP)
      ├──► CPGRAMS form         (ministry/dept, category, description + citizen profile)
      ├──► DIGIT PGR request    (serviceCode, address with landmark + GPS, description, photos)
      └──► Swachhata form       (category, GPS, landmark, photo)
```

- **One conversation fills all of them.** We store every portal's form as a **form schema**: field id, label, required or not, the allowed values (the exact dropdown lists), and how we fill it.
- **Every field has a "fill source":**
  - 🟢 **Auto:** known without asking (phone number, date, channel, GPS → ward/zone/pincode/district/state).
  - 🔵 **Inferred:** worked out from what the citizen said (category, sub-category, department, the dropdown chain, an English description).
  - 🟠 **Asked:** asked once, in plain words (where exactly, since when, how big).
  - ⚪ **Fixed:** the same for every Heli Saaku complaint (source = "Voice (Heli Saaku)", country = India, state = Karnataka).
  - 🔴 **Unknown:** left empty and flagged "officer to verify". **Never invented.**
- **The citizen never sees a dropdown.** They hear one sentence back: "Big pothole near Ganesha temple, 5th Cross, Malleshwaram, two weeks. Shall I file it?"

---

## 3. Field-by-field: who fills what

### 3.1 Sahaaya (Bengaluru)
| Field | How Heli Saaku fills it | Source |
|---|---|---|
| Category | From what was said → one of Sahaaya's 32 (e.g. "Road Maintenance(Engg)") | 🔵 |
| Sub Category | From what was said → one of the 207 (e.g. "Potholes") | 🔵 |
| Description | Clean English summary + the Kannada original | 🔵 |
| Address | Landmark as spoken + road + area ("Ganesha temple hatra, 5th Cross, Malleshwaram") | 🟠 confirmed aloud |
| Ward Name, Zone Name | GPS or the landmark → ward map (exact spelling "Malleshwaram", zone "West") | 🟢 |
| Image | "Can you send a photo?" | 🟠 optional |
| Complainant name | Only if offered | 🟠 optional |
| Complainant mobile | From the consent step | 🟢 |
| Grievance Mode | "Voice (Heli Saaku)" | ⚪ |

### 3.2 Karnataka iPGRS
| Field | How | Source |
|---|---|---|
| Mobile + OTP | Phone from the consent step; the OTP is read aloud by the citizen ("4-7-2-1"), only if a direct login is ever needed | 🟢/🟠 |
| Department → Line Department → Service → Grievance → Category → Sub Category → Officer | **The whole chain chosen from what was said**, using a lookup table of the options (the 40 departments are now known; the deeper lists load per department) | 🔵 |
| District → Taluk → Village/GP, Pincode | From the confirmed location | 🟢 |
| Name, Gender, Father/Spouse Name | Asked once by voice, only for this route; or "anonymous" | 🟠 |
| Grievance address | Same confirmed address | 🟠 |
| Description | The written-out description (§4.3a); must be **25–250 words**, only letters, numbers, commas and full stops | 🔵 |
| Documents | The photo, converted to PDF if a PDF is required | 🟠 optional |

### 3.3 CPGRAMS (central; for issues a city doesn't solve, or appeals)
| Field | How | Source |
|---|---|---|
| Name | Spoken once, read back letter by letter if unclear | 🟠 |
| Gender | Asked politely, "skip" allowed if the form allows | 🟠 |
| Address, Pincode | From the confirmed location | 🟢 |
| Country / State / District | India / Karnataka / Bengaluru Urban, from GPS | 🟢⚪ |
| Mobile | Consent step | 🟢 |
| Email, Phone | Usually none → left empty if optional | 🔴 |
| Ministry/Department, Category | From what was said (usually "State government / Karnataka" for civic issues) | 🔵 |
| Description | English (+ original) | 🔵 |
| Captcha, password | **Never by us** (see section 5) | — |

### 3.4 DIGIT PGR request (API-ready)
| Field | How | Source |
|---|---|---|
| `serviceCode` | From what was said, using the city's ServiceDefs **keywords** + names | 🔵 |
| `description` | English summary, ≤4,000 characters, plus the original words in `additionalDetail` | 🔵 |
| `address.landmark` | Exactly as spoken | 🟠 |
| `address.locality.code` | GPS/landmark → the city's boundary code | 🟢 |
| `address.geoLocation` | GPS, or the landmark's coordinates | 🟢 |
| `address.street`, `city`, `pincode`, `district`, `state` | From the location | 🟢 |
| `citizen.name`, `citizen.mobileNumber` | Consent step / optional name | 🟢🟠 |
| `source` | "heli-saaku-voice" | ⚪ |
| `documents[]` | Photo | 🟠 |
| `workflow.action` | "APPLY" | ⚪ |

### 3.5 What the citizen is actually asked
Across **all five forms (~45 fields)**, the citizen answers only:
1. "What's the problem?" (one sentence)
2. "Where is it? Any landmark?" (+ confirm)
3. At most 2 details ("since when?", "how big?")
4. Photo? (optional)
5. "Shall I file it?"

That's about **5 spoken answers instead of ~45 fields, 6 dropdowns, 2 captchas and an OTP.**

---

## 4. The LLM step

### 4.1 Where it's used, and where it isn't

| Job | Who does it | Why |
|---|---|---|
| Conversation flow (which question next) | **Our code** (state machine) | Predictable, testable |
| Hazard detection | **Keyword rules first**, LLM second | Safety never depends on a model alone |
| **Filling the form schemas from the conversation** | **LLM** (when a key is set) → **rules** (when not) | Mapping free speech to 207 sub-categories and a 6-step dropdown chain is exactly what an LLM is good at |
| Writing the English + Kannada summary | **LLM** → template | Natural wording |
| Ward/zone/pincode from GPS | **Our code** (map lookup) | Facts, not guesses |
| Amounts, phone numbers, IDs | **Our code** | An LLM must never invent a digit |

### 4.2 How the LLM call works (design only, no code yet)
- **Model:** **Claude Opus 5.5** (`claude-opus-5-5`), the current default. Use **`effort: "low"`** for this per-turn extraction to keep it fast and cheap. Thinking can't be turned off on this model; effort is the control. A cheaper model (Claude Haiku 5.5, `claude-haiku-5-5`) is an option if you want to trade quality for cost, but **only switch after testing it** on our sample conversations.
- **Output shape:** **structured outputs** (`output_config.format` with a JSON Schema, via the SDK's `messages.parse()`). The schema lists **only the allowed values** for each dropdown field (an enum), so the model **cannot return a category that doesn't exist**.
- **Every filled field also returns:**
  - `value`
  - `evidence`: the exact words from the transcript that support it (e.g. "dodda pothole"), so we can show the officer **why**
  - `status`: `filled` | `unknown` | `needs_confirmation`
- **Instructions in the system prompt:**
  - Fill only from what the citizen said; if unsure, return `unknown` (never guess).
  - Keep place names exactly as spoken; never translate them.
  - Pick dropdown values only from the given list.
  - Never fill a phone number, ID or amount (our code does those).
  - Write the description in plain English, plus Kannada.
- **Prompt caching:** the big, unchanging part (instructions + all form schemas + the 207 sub-categories + the iPGRS option tree) goes first and is cached. Only the conversation changes per call, so repeat calls are faster and cheaper.
- **Refusals:** check the `stop_reason` before reading the result. Enable server-side fallbacks (`fallbacks: "default"` with the `server-side-fallback-2026-07-01` beta), so a rare refusal is retried on a fallback model automatically.
- **Key safety:** the call runs **on our server**, and the Anthropic key never reaches the phone. No key set → the **rules engine** fills the forms (keyword lists per category in 4 languages), and the Settings screen shows "AI form-filling: key not set".

### 4.3 Checks after the LLM (our code, always)
1. Every dropdown value is in the official list, or the field becomes `unknown`.
2. Every required field is filled, or it's asked once, or flagged "officer to verify".
3. The `evidence` text really appears in the transcript, or the field is dropped.
4. The location fields come from the confirmed location, never from the LLM.
5. **The citizen sees and can edit the form before anything is filed** (§6).

### 4.3a Writing out what the citizen said ("elaboration")
Citizens speak in short, mixed-language bits: *"Road alli dodda pothole ide, two weeks aaytu, bike accident aagtide… Ganesha temple hatra, 5th cross… bus stop."* The officer needs one clear paragraph. The LLM writes it, under these rules:

| Rule | Example |
|---|---|
| **Use every fact the citizen gave**, from all answers, in one paragraph: what, where (landmark + street + ward), since when, harm, what they ask for | "A large pothole on 5th Cross, Malleshwaram, near the Ganesha temple by the bus stop. It has been there for about two weeks, and bikes are having accidents because of it. Please repair it." |
| **Add nothing.** No size in metres, no injuries, no number of accidents, no dates the citizen didn't give | "dodda" → "large", never "2 feet wide" |
| Every sentence is backed by a quoted span of the transcript (`evidence`); a sentence with no evidence is dropped by our code | "bikes are having accidents" ← *"bike accident aagtide"* |
| Plain words, short sentences, polite ending ("Please repair it."); no blame, no emotion added | — |
| **Two versions:** English for the office, and the citizen's language to read and hear | Kannada shown under the English |
| The **citizen's own words are kept** and shown under the description, and saved with the complaint | "Your words: …" |
| Location text comes from the confirmed location, not from the LLM | Ward and zone marked AUTO |
| No key set → a template fills the same paragraph from the fields: "{size} {problem} on {street}, {ward}, near {landmark}. It has been there for {since}. {harm}." | Same screen, plainer text |

The description is one field of the structured output, generated in the same call as the dropdowns, so it costs almost nothing extra.

### 4.4 Rough cost
One form-filling call ≈ 3–4k cached input tokens + ~1k fresh input + ~0.5k output. At Opus 5.5 list prices ($4 / $20 per million tokens, cached reads much cheaper), that's **roughly ₹1–2 per complaint**, less with caching. For the 3,000-complaint pilot, that's a few thousand rupees. Measure on real calls before quoting it in the deck.

---

## 5. Getting the form into the government system

| Route | How | When |
|---|---|---|
| **A. Direct API** | DIGIT PGR `_create`; any city on DIGIT, or a Sahaaya API if GBA/ICCC grants access | Best. Needs a partnership agreement |
| **B. Assisted filing** | Heli Saaku hands a **ready-filled form** to a person who files it: the Sahaaya helpline agent, a ward office clerk, or a Saathi helper. Every field is shown in the portal's own order and wording, with copy buttons; the photo and PDF are attached. | Works **today**, with no API. Turns a 6-minute call into a 30-second paste |
| **C. Export** | CSV/JSON in Sahaaya's or DIGIT's field format for bulk upload | For the pilot's daily batch to the ward office |
| **D. Citizen self-filing** (iPGRS/CPGRAMS) | A pre-filled "packet" the citizen or a family member opens on the portal; we read out the registration number they get back | When the city has no other route |

**What we will never do:** automate logins, OTPs or **captchas** on government portals, or file in a citizen's name without their spoken "yes". Captchas exist to stop bots. Bypassing them is against the portals' terms, and against our safety rules.

**Pitch line:** *"Today, Sahaaya's helpline staff fill this form for 36% of complaints by hand. Heli Saaku fills it for them, and for everyone else, in any language."*

---

## 6. What the citizen and officer see

### Citizen: "Check your complaint" (the last step before filing)
The order is: **we ask questions → the citizen answers by voice → the citizen sees the filled form, editable → they file it.**
- **Top: "What we will send".** The written-out description (§4.3a) in English, the Kannada version under it, and the citizen's own words under that. Buttons: **Hear it** (read aloud), **pencil** (type), **mic** (say a change, e.g. "three weeks, not two").
- **Below: the form, editable.** Problem (category · sub-category), Where, Since when, Danger, Photo. Each field has its **own mic and pencil**. Tapping a mic opens listening on that field only; the new answer replaces just that field, and the description is rewritten to match. Ward, zone and phone are filled automatically and marked **AUTO**.
- **Bottom:** a big **"File complaint"** button and a mic orb for "speak a change". Saying **"haan, file it"** files it too. Nothing is filed before this.
- Web app: the same step on one page. Desktop shows the description and "What you told us" (each question with the answer) on the left and the form on the right; on a phone they stack.
- "Your form, filled" (all 23 Sahaaya boxes with coloured dots for how each was filled) stays as a "See the full form" link from this screen.

### Officer (new screen: "Send to government system")
- Tabs per portal (Sahaaya · iPGRS · CPGRAMS · DIGIT PGR), each showing the form **in that portal's order and wording**, with evidence ("why we chose Potholes: *'dodda pothole ide'*") and a copy button per field.
- **"Send by API"** where a route exists; else **"Copy all"**, **"Download PDF"** and **"Export CSV"**.
- Unknown fields in amber: "Officer to verify".

Both screens are on the design canvas.

---

## 7. Prototype scope (for 30 Nov)
1. Form schemas for **Sahaaya** (real categories from the dataset) and **DIGIT PGR** (from the open-source repo). iPGRS and CPGRAMS as partial schemas, labelled "option lists to be confirmed".
2. Rules-based form filling (works with no key) + the LLM filler behind `ANTHROPIC_API_KEY` ("key not set" otherwise).
3. Citizen "Your form, filled" card + officer "Send to government system" tabs with Copy/CSV/JSON export.
4. A DIGIT PGR `_create` request body generated (shown, not sent; there's no live city server in the prototype).
5. Tests: 20 sample conversations → expected form values; the check that dropdown values are always from the official list.

---

## 8. What I could and couldn't verify
| Source | Status |
|---|---|
| CPGRAMS public pages (register, login, status, FAQ) | ✅ Read live |
| CPGRAMS NIC user manual (officer side) | ✅ Read (PDF) |
| CPGRAMS citizen complaint form fields | ✅ **Read live while signed in, 28 Nov 2026** (terms → organisation → full form). The Samadhan Didi voice chatbot was seen but not tried |
| iPGRS (Praja Seva) live form | ✅ **Read live on 28 Nov 2026**: all 3 steps, every field, the mic and the AI suggestion (nothing was typed in or submitted). The deeper dropdown lists (below Department) load only after a choice, so they are not copied yet |
| Sahaaya fields and categories | ✅ From 1.23M real records |
| DIGIT PGR schema + API | ✅ From the open-source code |
| AP municipal PGR manual | ❌ That site's certificate has expired too |

### Sources
- CPGRAMS: [pgportal.gov.in](https://pgportal.gov.in/Home/), [Lodge grievance (login first)](https://pgportal.gov.in/Home/LodgeGrievance), [Registration](https://pgportal.gov.in/Registration), [CPGRAMS user manual (NIC)](https://pgportal.gov.in/CPGOFFICE/Documents/CPGRAMS-Help.pdf)
- iPGRS: [NeGD directory](https://negd.gov.in/isl/Directory/statedata/407), [Kolar DC: how to lodge](https://kolar.nic.in/en/service/how-to-lodge-a-grievance/)
- Sahaaya data: [Vonter/bbmp-citizen-grievances](https://github.com/Vonter/bbmp-citizen-grievances)
- DIGIT PGR: [egovernments/Citizen-Complaint-Resolution-System](https://github.com/egovernments/Citizen-Complaint-Resolution-System)
- Swachhata: [SBM Urban](https://sbmurban.org/swachhtha-app)
