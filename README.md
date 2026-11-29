 README 

*Challenge A: Attendee Growth, Mumbai*

**Name :** Anshika Mishra 

Roll number: `22B4242`

**Track Chosen:** Challenge A - Attendee Growth

**Target City:** Mumbai (MMR)

**Live Working Product:** https://campusfest-mumbai-growth-center.vercel.app

**GitHub Repository:** https://github.com/Anshika-Mishra-22/campusfest-mumbai-growth-center

**Deliverables Included:**

1. `RISA_Growth_APM_Strategy_Mumbai_ChallengeA.pdf` - 3-slide executive strategy deck.

2. **CampusFest Mumbai: Growth Center** (`https://campusfest-mumbai-growth-center.vercel.app`) - Live React + TypeScript + Recharts analytics dashboard, What-If budget simulator, persistent campaign/task/decision-log manager, Data Audit drawer, Light/Dark mode, and embedded **CampusFest AI** Copilot powered by a server-side Vercel Function calling Google Gemini.

3. `RISA_Growth_APM_README.md` - Documentation covering research, data-cleaning audit, calculations, prioritization framework, setup/testing instructions, tools used, and known limitations.

## 1. Strategic Rationale: Why Challenge A & Why Mumbai?

* **Why Challenge A (Attendee Growth) is P1:** Sponsorship revenue follows crowd quantity and quality. Solving verified student turnout first creates an undeniable value proposition for consumer brands in Phase 2.

* **Why Mumbai Over Delhi (Data-Backed):**

  * **Distributed College Density:** University of Mumbai has **700+ affiliated colleges (500K+ students)** alongside IIT Bombay, NMIMS, VJTI, SPIT, and St. Xavier's ([Rebellion Research](https://www.rebellionresearch.com/mumbai-university-vs-delhi-university)), and Maharashtra ranks #2 in India with **5,390 colleges** ([AISHE / VidyaNirbhar](https://www.vidyanirbhar.com/how-many-colleges-in-india/)). By contrast, Delhi University has **91 affiliated colleges** with low college density (**8 colleges per lakh youth**, concentrated in North/South Campus). Because our highest-performing historical channels are *College Partnerships* (85.6% show-up) and *Campus Ambassadors* (75.0% show-up), Mumbai's multi-college spread scales cleanly without single-campus saturation.

  * **Low-Friction Student Transit:** The [Mumbai Suburban Railway carries 6.2M-7.5M daily riders](https://en.wikipedia.org/wiki/Mumbai_Suburban_Railway) ([127.1M on Central Railway in Jan 2026](https://indianexpress.com/article/cities/mumbai/127-million-passengers-travelled-on-mumbai-suburban-trains-in-jan-2026-central-railway-10540234/)) plus [1.05M daily Mumbai Metro riders](https://en.wikipedia.org/wiki/Mumbai_Metro). Low ₹10-₹20 fares reduce festival-day commute friction compared to Delhi's higher Metro fares and harsh 38-42°C mid-April (Apr 12-13) daytime heat ([Delhi Metro: 6.46M daily riders](https://en.wikipedia.org/wiki/Delhi_Metro)).

  * **Proven Fest Culture Ceiling:** Mumbai already hosts India's largest student-run fests, including IIT Bombay's [Techfest (\~1.75 lakh footfall) and Mood Indigo](https://iitianvibes.com/blog/iit-fests-2026-guide-premier-college-events/), demonstrating strong cross-city weekend turnout.

## 2. Data-Cleaning Audit (`Attendee Dataset.xlsx`)

Following every rule in the workbook's `Read me` tab before computing any KPI:

1. **Deduplication of Import Retries:** Removed **26 exact duplicate rows** sharing identical stable source IDs (`2` in `Daily Marketing`, `4` in `Registration History`, `20` in `Check-ins`).

2. **External-Only Filtering:** Excluded **60 non-external accounts** from `People` (`40` `internal`, `10` `staff`, `10` `test`), leaving **3,625 unique external people**.

3. **Latest-State Snapshot Logic:** Computed each registration's status using the maximum `effective_at` timestamp in `Registration History` (`2,500` confirmed, `183` cancelled, `88` waitlisted, `29` interested out of `2,800` external registrations).

4. **Verified Attendance Count:** Filtered `Check-ins` to `person_type == 'external'`, `result == 'admitted'`, `verification == 'verified'`, and counted **unique `person_id`** (`2,050` unique attendees across `3,250` valid scan events: `1,925` campaign-attributed + `125` direct walk-ins; `1,430` unique on Day 1, `1,345` on Day 2, `725` attended both days).

5. **Net Posted Spend:** Summed net posted debits less credits (`₹2,74,000` total, including the `-₹2,500` credit in Week 15).

### Key Historical Diagnosis (The 55.5% Spend Leak)

| Channel | Net Spend (₹) | Identified | Regs | Verified Attendees | Reg -> Show % | Cost / Att (₹) | 
| ----- | ----- | ----- | ----- | ----- | ----- | ----- | 
| Student Referrals | 19,000 | 410 | 350 | 275 | 78.6% | ₹69.1 | 
| Organic Search | 14,000 | 290 | 250 | 195 | 78.0% | ₹71.8 | 
| College Partnerships | 31,000 | 500 | 450 | 385 | 85.6% | ₹80.5 | 
| Community Groups | 16,000 | 250 | 200 | 165 | 82.5% | ₹97.0 | 
| Campus Ambassadors | 42,000 | 600 | 520 | 390 | 75.0% | ₹107.7 | 
| **Paid Social** | **93,000** | **960** | **680** | **340** | **50.0%** | **₹273.5** | 
| **Creator Partners** | **59,000** | **490** | **350** | **175** | **50.0%** | **₹337.1** | 
| Direct / Walk-In | 0 | 125 | 0 | 125 | Walk-in | ₹0.0 | 
| **TOTAL (Unique Ext)** | **2,74,000** | **3,625** | **2,800** | **2,050** | **73.2%** | **₹133.7** | 

* **Core Finding:** Paid Social + Creator Partners consumed **55.5% of spend (₹1.52L)** for only **25.1% of attendees (515)** at 50% show-up, while the 5 peer/organic channels + direct walk-ins used **44.5% of spend (₹1.22L)** for **74.9% of attendees (1,535)** at ₹79.5 blended cost per attendee.

## 3. Quantitative Model & Prioritization Framework (2026 Mumbai Plan)

* **Targets & Constraints:**

  * **Base Case:** **5,000 verified attendees** (2.44x YoY) on **₹4.60L budget** (`₹92.0` blended cost/attendee, `80.0%` show-up).

  * **Stretch Target:** **7,000 verified attendees** (3.41x YoY) on **₹5.00L budget** (`₹71.4` blended cost/attendee, `84.0%` show-up), unlocking a `₹40K` Week-6 dynamic reserve.

  * **Venue Capacity Cap:** `4,500` peak/day and `8,000` unique visitors across 2 days (Stretch = `87.5%` utilization).

* **Prioritization Framework:** Weighted RICE (`(Reach x Impact x Confidence) / Effort`):

  1. **College Society Co-Hosting (Score 92 - Double Down):** +1,750 Base / +2,400 Stretch | ₹1.35L

  2. **Group "Squad Pass" Referrals (Score 88 - Double Down):** +1,350 Base / +2,000 Stretch | ₹0.95L

  3. **WhatsApp Pass & Waitlist Engine (Score 84 - Double Down):** +950 Base / +1,400 Stretch | ₹0.55L

  4. **Pay-Per-Attendee Campus Reps (Score 68 - Cap & Watch):** +750 Base / +950 Stretch | ₹0.90L

  5. **Retargeting Ads & Organic Search (Score 29 - Cut Cold Spend):** +200 Base / +250 Stretch | ₹0.85L (`₹45K` retargeting + `₹40K` search/clubs)

## 4. Product Architecture, Setup & Stress-Testing

* **Live Production App:** Open https://campusfest-mumbai-growth-center.vercel.app directly in any browser (no login or API key entry needed).

* **Local Development Setup:**

  1. Clone the repository: `git clone https://github.com/Anshika-Mishra-22/campusfest-mumbai-growth-center`

  2. Install dependencies: `npm install`

  3. Set `GEMINI_API_KEY` in `.env.local` (or Vercel Environment Variables) for the serverless endpoint `api/copilot.ts`.

  4. Run locally: `npm run dev`

* **Key Standout Features Implemented:**

  * **Data Audit Drawer:** Transparently documents the 26 removed retry duplicates, 60 excluded internal/staff/test IDs, 125 direct walk-ins, and Week-15 net credit (`-₹2,500`).

  * **Interactive What-If Budget Simulator:** Preview projected attendee gains before applying shifts live.

  * **Server-Side Verified Copilot (`api/copilot.ts`):** Pre-computes exact live totals (`totalSpend`, `totalAttendees`, `blendedCAC`, `overallShowUp`) on the server before calling Google Gemini, preventing LLM arithmetic errors even after user edits.

  * **Decision Audit Trail:** Every Copilot-proposed action requires explicit **Confirm & Execute** approval and writes to campaigns, tasks, and the timestamped Decision Log.

* **Verified Reviewer Stress Tests (All Passed):**

  1. **Unfamiliar scenario math:** Asked *"If College Partnerships drops by 80 attendees, what happens to our blended cost per attendee?"* -> returned exact `₹274,000 / 1,970 = ₹139.09`.

  2. **Closed-loop execution:** Clicked `Pause Paid Social & shift ₹30,000 to College Partnerships` -> clicked **Confirm & Execute** -> verified KPIs jumped to `2,313` attendees (`₹118.46` CAC) and charts/tasks/Decision Log updated live.

  3. **Persistence + follow-up:** Refreshed (`F5`), confirmed `2,313` persisted, and verified the Copilot recalculated using the edited `2,313` state.

  4. **Uncertainty refusal:** Asked about attendee age and bank cash received -> cleanly refused with data-scope explanation.

  5. **Reset Baseline:** Restored exact cleaned 2025 baseline (`2,050` attendees) cleanly.

## 5. Tools Used & Known Limitations

* **Tools & Stack Used:** Python (`openpyxl`) for dataset cleaning and verification; HTML/CSS + Chromium for the 3-slide strategy PDF; **Bolt.new** (free tier) for initial React + TypeScript + Vite + Tailwind + Recharts scaffolding; **GitHub** for version control and manual edits to `api/copilot.ts` and `src/copilot.ts`; **Google AI Studio** (`GEMINI_API_KEY`) for the live Copilot; and **Vercel** (Hobby free tier) for production hosting and serverless API execution.

* **What Was Modified & Verified Manually:** Audited and cleaned raw Excel tables (deduplication + external filtering), fixed Show-Up % formula (`attendees / registrations`) and zero-spend exclusion in channel rankings, built server-side total pre-computation and deterministic action proposal matching in `api/copilot.ts`, and verified all 5 stress tests on production.

* **Known Limitations:**

  * Edits persist in browser `localStorage` per device; for multi-user team collaboration in production, the `campaigns`, `tasks`, and `decision_log` state can be connected directly to a Supabase Postgres backend.

  * Historical campaign attribution is first-touch/observational and does not prove multi-touch causal lift (addressed in 2026 via our 10% holdout test on Bet #3).
