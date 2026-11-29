# What government complaint systems collect, and how Heli Saaku covers it

Research notes · 27 Nov 2026 · for the Heli Saaku prototype and pitch deck

Goal: every complaint Heli Saaku files should contain **everything the city's own systems need**, so it can be pushed into them without an officer re-typing anything. The citizen gives all of it **by voice**.

---

## 1. Systems we looked at

| System | Who runs it | Scope | How people file today |
|---|---|---|---|
| **Sahaaya 2.0** | BBMP / now Greater Bengaluru Authority (GBA), run by the Integrated Command and Control Centre | Bengaluru civic complaints | App (pulled from stores in Jan 2025), web, WhatsApp 9480685700, helpline 1533 / 080-22660000, X (Twitter), email |
| **iPGRS / Janaspandana** | Centre for e-Governance, Govt. of Karnataka | All Karnataka state departments | Web portal, helpline **1902**; an AI/WhatsApp voice version is reported to be in trial |
| **CPGRAMS** | DARPG, Govt. of India | Central ministries (escalation route) | pgportal.gov.in, app |
| **Swachhata-MoHUA app** | Ministry of Housing and Urban Affairs | Sanitation in about 4,000 cities | Photo first, then category; GPS from the photo plus a typed landmark |

---

## 2. Fields each system collects

**Sources:**
- Sahaaya: the public complaint pages, as parsed by the open dataset [Vonter/bbmp-citizen-grievances](https://github.com/Vonter/bbmp-citizen-grievances), with the source at smartoneblr.com and mahitikanaja.karnataka.gov.in.
- iPGRS: the state citizen user manual.
- Swachhata: the MoHUA and district guides.

### Sahaaya 2.0 (Bengaluru), the most important one for us

| Field | Notes |
|---|---|
| Complaint ID | Sequential number |
| Category | e.g. Road Maintenance (Engg), Solid Waste (Garbage) Related, Electrical, Storm Water Drain (SWD), Health Dept, Forest, veterinary, Sanitation, Parks and Play grounds, Town Planning, Traffic Engineer Cell (TEC), Plastic, Advertisement, Revenue, E-khata, Others. There are about 18–25 categories. |
| Sub Category | e.g. Potholes, Garbage Dump, Street Light Not Working, dog bite, water stagnation, dead animal, burning of garbage |
| Description | Free text |
| Grievance Date | Date and time |
| Zone Name | BBMP/GBA zone |
| Ward Name | Ward |
| Address | Free text |
| Image | The citizen's photo |
| Grievance Mode | Which channel it came from (app, web, WhatsApp, call…) |
| Grievance Status | Registered, In Progress, Forwarded Task, ReOpen, Resolved, Closed, Rejected, Non Relevant |
| Staff Name, Staff Designation | The officer who owns it |
| Staff Remarks | The officer's notes |
| Staff Recent Added Image | **Photo after the fix** |
| Rating, Rating Remarks | **The citizen's feedback** after closure |
| Complainant Name, Mobile, Contact Details | Private, not in the public dataset |
| Escalation | Citizens can escalate an unresolved complaint **twice** (Sahaaya 2.0 feature) |

### iPGRS (Karnataka state)

| Field | Notes |
|---|---|
| Mobile number + OTP | Login; citizen details are filled in automatically after that |
| Department → Line Department → Service → Grievance → Grievance Category → Sub Category | **A chain of 6 dropdowns + officer.** Since late 2026 the portal suggests them with AI from the typed description (checked live 28 Nov 2026, FORMS.md §1.2). The citizen still has to write 25+ words themselves. |
| Grievance address | Where the problem is |
| Description | Free text |
| Documents | Uploads |
| Output | A unique Grievance ID on screen plus an SMS |

### CPGRAMS (central)

| Field | Notes |
|---|---|
| Name, gender, address (country, state, district), pincode, mobile, email | Registration |
| Ministry/department, category | Dropdowns, with auto-routing being added |
| Description, supporting document | Free text plus a file |
| Output | A registration number to track, and feedback after closure |

### Swachhata-MoHUA

| Field | Notes |
|---|---|
| Photo (required) | Taken first |
| GPS | Read from the photo |
| Landmark | Typed by the citizen |
| Category | About 17 categories: garbage dump, garbage vehicle not arrived, dustbins not cleaned, sweeping not done, dead animal(s), open manholes/drains, stagnant water, public toilet issues… |
| SLA (deadline) per category | e.g. 12 hours for garbage dump, 48 hours for a dead animal |

---

## 3. Lessons for Heli Saaku

1. **One complaint, many agencies.** Bengaluru problems are not all handled by the city corporation. Routing has to pick the right agency, and the citizen should never need to know which one.

   | Problem | Responsible agency | Public helpline |
   |---|---|---|
   | Pothole, road, footpath, streetlight, tree, stray dogs, drains | City corporation (GBA/BBMP) via Sahaaya | 1533 |
   | Garbage collection | Bengaluru Solid Waste Management Ltd (BSWML), via Sahaaya | 1533 |
   | **Fallen live wire, power cut, electric pole** | **BESCOM** (electricity) | **1912** |
   | **Water leak, no water supply, sewage overflow** | **BWSSB** (water board) | **1916** |
   | Traffic signal | Bengaluru Traffic Police / TEC | — |
   | Danger to life | Emergency | **112** |

   *These helpline numbers are widely published, but check each against the agency's own site before showing it in the app.*

2. **Keep both "Category" and "Sub Category"** in the city's own wording, so a complaint drops straight into Sahaaya with no re-mapping. Our 8 spoken categories become their category and sub-category in code.
3. **Zone and ward come from the location**, never from asking the citizen (the citizen doesn't know them).
4. **"Grievance Mode" should be "Voice (Heli Saaku)"**, so the city can measure how many new people voice brings in.
5. **Close the loop the way Sahaaya does, but by voice:** the after-fix photo from the officer, and a spoken rating ("Was it fixed?" plus 1–5) instead of a star form. Their **two escalations** match our overdue escalation.
6. **SLAs per category** (as Swachhata does): set a deadline per category, and use it for "overdue" instead of one flat 7 days.
7. **Photo plus landmark** is already the government pattern (Swachhata), so our "GPS or spoken landmark plus optional photo" fits how officers work.
8. **Name is optional, phone is required** (for updates). Collect the name only if the citizen offers it. Phone numbers stay private, as in the public Sahaaya data.
9. **iPGRS (now Praja Seva) is the best "before" example, told honestly:** it has a mic and an AI department suggestion, but the citizen must still write 25+ words alone, pick district and taluk, check 7 dropdowns, do an OTP and give a father's or spouse's name. Heli Saaku asks the questions and writes it for them.

---

## 4. Heli Saaku complaint record, mapped to government fields

| Heli Saaku field | Collected by voice how | Sahaaya | iPGRS | CPGRAMS | Swachhata |
|---|---|---|---|---|---|
| `id` | Generated, spoken digit by digit | Complaint ID | Grievance ID | Reg. no. | ✓ |
| `category` + `sub_category` (city wording) | Understood from the description ("dodda pothole") | Category / Sub Category | Category / Sub Category | Category | Category |
| `agency` + `department` | Routing table, never asked | (department) | Department → Line Dept → Service | Ministry/Dept | ULB |
| `description_english`, `description_kannada`, `original_words` | What the citizen said, cleaned and translated | Description | Description | Description | — |
| `location.gps`, `location.landmark` (as spoken), `location.address` | GPS permission, or "Which area? Any landmark?" | Address | Grievance address | Address | GPS + landmark |
| `location.ward`, `location.zone` | Worked out from GPS or the landmark | Ward Name, Zone Name | — | District/pincode | ULB |
| `details{}` | Category questions (size, since when, accidents…) | (inside Description) | (inside Description) | — | — |
| `photo` | Optional: "Can you send a photo?" | Image | Documents | Document | Photo (required) |
| `channel = "voice-heli-saaku"` | Automatic | Grievance Mode | — | — | — |
| `created_at` | Automatic | Grievance Date | ✓ | ✓ | ✓ |
| `status` | Officer buttons | Grievance Status | ✓ | ✓ | ✓ |
| `assigned_officer`, `officer_remarks` | Officer dashboard | Staff Name / Designation / Remarks | ✓ | ✓ | ✓ |
| `after_photo` | Officer uploads when resolved | Staff Recent Added Image | — | — | ✓ |
| `citizen_rating`, `citizen_confirmed_fixed`, `rating_remarks` | "Was it fixed? How happy are you, 1 to 5?" | Rating / Rating Remarks | — | Feedback | ✓ |
| `escalation_level` (0–2), `sla_due_at` | Automatic from the category SLA | Two escalations | — | Appeal | SLA |
| `phone` (private), `name` (optional) | Consent step, spoken digits read back | Complainant Mobile / Name | Mobile + OTP | Mobile, name | Mobile |
| `language`, `transcript[]`, `audio`, `confidence` | Recorded with consent | — | — | — | — |
| `duplicate_count`, `merged_report_ids` | Merge within 50 m | — | — | — | — |
| `urgent`, `hazard_type` | Hazard check | — | — | — | — |
| `unresolved[]` | "Officer to verify" items | — | — | — | — |

**The bottom rows (language, audio, duplicates, hazard, unresolved) are fields no government system has today.** That's our added value.

---

## 5. GitHub repos that matter for us

| Repo | Why it matters | Licence | How we'd use it |
|---|---|---|---|
| [Vonter/bbmp-citizen-grievances](https://github.com/Vonter/bbmp-citizen-grievances) | **The real Sahaaya data**: categories, sub-categories, ward and zone names, statuses, from 2020 to now | ODbL (attribute; share-alike if we redistribute an adapted database) | Pull the real category/sub-category list, ward names and status values, and realistic seed numbers. Credit it in the README. |
| [datameet/Municipal_Spatial_Data](https://github.com/datameet/Municipal_Spatial_Data/tree/master/Bangalore) | **Bengaluru ward boundaries** as GeoJSON (243 wards, 2022 delimitation, from KSRSAC) | CC BY-SA 2.5 India | Ward lookup from GPS for the 2 pilot wards. These are older than the current GBA wards, so mark them as such. |
| [coding-parrot/pothole-reporter](https://github.com/coding-parrot/pothole-reporter) | Karnataka local-body list with officer contact emails, plus ward polygons | MIT | Reference for routing to the right local body later |
| [reply2vikas/civicpulse](https://github.com/reply2vikas/civicpulse) | Severity per Sahaaya category, worked out from real data | — | An idea for our urgent-first sorting; write our own version |
| [VisionStack-404/CIVIX-PULSE](https://github.com/VisionStack-404/CIVIX-PULSE) | Merging duplicates by distance + text + image | — | An idea only |
| [ppraveen2023/saathi](https://github.com/ppraveen2023/saathi) | A `MOCKED.md` saying honestly what's real and what's faked | — | Do the same in our README for the judges |

We don't copy any of their code: the rules require code written during the hackathon. We use **open data** (with credit) and **ideas**.

---

## 6. What the real Sahaaya data says (1.23 million complaints, Jan 2020 – Aug 2026)

Source: [Vonter/bbmp-citizen-grievances](https://github.com/Vonter/bbmp-citizen-grievances) (ODbL), the `citizen-grievances.csv.gz` file downloaded on 27 Nov 2026. It covers 32 categories, 207 sub-categories and 485 ward names.

### 6.1 Numbers for the pitch deck

| Finding | Number | Why it matters |
|---|---|---|
| Complaints per day in 2026 | **≈ 1,070/day** (248,182 in Jan–Aug) | Update the pitch's "750 a day" figure |
| Complaints in 2025 | 342,560 | Volume is growing fast (2023: 119k → 2025: 343k) |
| **The #1 channel is a phone call** | **Sahaaya Helpline 36%** of 2026 complaints; the app is 29%, WhatsApp 5% | **People already prefer to talk.** The helpline staff type the form for them. Heli Saaku automates exactly that, for any language, at any hour. |
| An AI channel already exists | "BBMP AI" 1.8% and "Chatbot" in 2026 | The city is open to AI intake; we feed it |
| Complaints marked Closed | 91% | Looks good on paper… |
| …but citizens who rated the fix | **only 3.3%** of all complaints | Nobody asks the citizen. Heli Saaku asks by voice. |
| Rated 1–2 stars out of 5 | **54% for roads and potholes**, 54% for stray animals, 39% for garbage, 27% for streetlights | Many "closed" complaints aren't really fixed. This backs our "closes only when the citizen confirms" rule. |
| Officers' closing remarks | Mostly one word: "Attended", "Resolved", "Clear" | No evidence of the fix. We require an after-photo plus the citizen's spoken confirmation. |
| Assignment | "1st Assignment Based on Ward Mapping" | The city routes by ward automatically, so getting the ward right is the key field |

### 6.2 Our 8 spoken categories mapped to Sahaaya's real Category › Sub Category

| Heli Saaku (what the citizen says) | Sahaaya Category › Sub Category (exact wording) | Usual officer role |
|---|---|---|
| Pothole / road | Road Maintenance(Engg) › Potholes · Road cutting · Footpath · Debris Removal / Construction Material · footpath encroachment; Road Infrastructure › Road Infrastructure | AE (Assistant Engineer) |
| Garbage | Solid Waste (Garbage) Related › Garbage dump · Garbage vehicle not arrived · Sweeping not done · Garbage dumping in vacant sites · Dead animal(s) · Burning of Garbage in Open Space · Public dustbins not cleaned | JHI (Junior Health Inspector), Marshal |
| Streetlight | Electrical › Street Light Not Working · Street Lights Switched On During Day Time · Requirement For New Street Lights · Park Lights Not Working | AE / JE (Electrical) |
| Water leak / no supply | Road Maintenance(Engg) › water leakage on road; Water Crisis › Water related issue. **Most water problems go to BWSSB, outside Sahaaya.** | AE; BWSSB |
| Drainage | Road Maintenance(Engg) › Road side drains · water stagnation; Storm Water Drain(SWD) › Maintenance of SWD · Sewerage water left in SWD · Garbage thrown in storm water drain | AE (SWD) |
| Fallen tree | Forest › Removal of dead/fallen trees · obstructions Branches / Trees. | DYRFO / RFO (forest officers) |
| Stray animals | veterinary › Stray dog related complaints · Stray/Rabid dog bite · Fatally injured - Needs immediate attention · Animal Rescue · Stray cattle related complaints | VI (Veterinary Inspector) |
| Other | Others › Others, or the closest of the 207 sub-categories | — |

**Hazard-related sub-categories that already exist** (for our URGENT flag): Electrical › Open Electrical Junction Box · Earthing Issue relate to Electric Poles/Panel Boards; Road Maintenance(Engg) › Overhanging cables; Advertisement › Unsafe Hoardings; veterinary › Stray/Rabid dog bite · Fatally injured; Health Dept › Dengue positive. **A fallen live wire is not a Sahaaya category; it belongs to BESCOM.**

### 6.3 Real values to use in the prototype

- **Statuses:** Registered → In Progress → Resolved / Closed, plus ReOpen, Rejected, Non Relevant, Long Term Solution, Forwarded Task, Transferred Task.
- **Zones** (older BBMP 8): East, South, Mahadevapura, Bommanahalli, RR Nagar, West, Yelahanka, Dasarahalli. New GBA-era names are appearing in 2026 data (Malleshwaram, Jayanagar, Gandhinagara, C.V. Raman Nagar, K.R. Pura, Byatarayanapura, Rajarajeshwarinagar), so the city is mid-change.
- **Pilot wards, exact spelling:** **"Malleshwaram"** and **"Rajaji Nagar"**, both in **West** zone.
- **Channels** ("Grievance Mode"): Sahaaya Helpline, Nammabengaluru App, Whatsapp, BSWML Control Room, BBMP AI, Chatbot, Smart City Mobile App, e-Janaspandhana… We add **"Heli Saaku (voice)"**.
- **Rating:** 1–5, plus Rating Remarks.

## 7. Still to confirm

- The current GBA ward list (the city moved to GBA with new corporations; the pitch says 369 wards). The DataMeet boundaries are the 2022 version.
- Whether Sahaaya or iPGRS offer an API for filing complaints. For the prototype we export in Sahaaya's field format; for the finale we ask GBA/ICCC for access.
- Helpline numbers (1533, 1912, 1916, 1902): check each on the agency's site before showing them in the app.

### Sources
- Sahaaya: [Deccan Herald on Sahaaya 2.0](https://www.deccanherald.com/india/karnataka/bengaluru/bengaluru-civic-bodys-sahaaya-grievance-system-helps-but-can-be-better-2793634), [double escalation](https://www.deccanherald.com/india/karnataka/bengaluru/sahaaya-2-0-s-double-escalation-feature-plugs-no-resolution-gap-2873920), [pulled from app stores](https://www.deccanherald.com/india/karnataka/bengaluru/bbmp-s-sahaaya-pulled-from-app-stores-leaving-citizens-in-a-lurch-3379354), [BBMP other services](https://site.bbmp.gov.in/otherservices.html)
- iPGRS: [Citizen user manual](https://uni-mysore.ac.in/english-version/pdf/Citizen%20User%20Manual%20English%20(1).pdf), [NeGD directory](https://negd.gov.in/isl/Directory/statedata/407), [1902 short code](https://dot.gov.in/node/18433)
- CPGRAMS: [pgportal.gov.in](https://pgportal.gov.in/Home/), [CPGRAMS help](https://pgportal.gov.in/CPGOFFICE/Documents/CPGRAMS-Help.pdf)
- Swachhata: [SBM Urban](https://sbmurban.org/swachhtha-app), [Washim district guide](https://washim.gov.in/en/solid-waste-management/), [Hans India](https://www.thehansindia.com/news/cities/bengaluru/swachhata-app-20-using-civic-engagement-to-improve-public-toilet-infrastructure-708469)
- Karnataka voice AI: [AI grievance system](https://www.oneindia.com/bengaluru/ai-driven-public-grievance-system-to-go-live-in-karnataka-next-month-citizens-can-report-civic-issue-7912793.html), [WhatsApp helpline](https://www.newsbytesapp.com/news/science/karnatakas-ai-whatsapp-helpline-file-complaints-without-forms/tldr)
