# Atlas data baseline

Captured **12 Nov 2026, 23:00 UTC** (Fri 13 Nov 2026 in Singapore) from a fresh browser with no saved changes (no uploads, edits, triage or demo reset). It was read from the seed data and the running preview. No code or data was changed.

Many numbers depend on the date: alerts, bench ages, "this week" and the period labels. Re-check them on a date in the same week (w/c 9 Nov 2026), or expect the date-driven figures to move. Where an expected value in the request differs from what the app shows today, the difference is listed under **Differences found**.

---

## 1. SEA

### 1.1 Named people, IDs and engagements

**SEA personas**
| Persona | Role | Lands on |
|---|---|---|
| Mei Ling Tan | Scheduler | /sea/dashboard |
| Wei Ting Lim | SEA RM Lead | /sea/overview |
| Jun Hao Chen | SEA Admin | /sea/admin |

Every SEA person has Resource Manager "Mei Ling Tan" and practice manager "Wei Ting Lim". Employee IDs run from SEA-100001 to SEA-103000.

**Named records**
| ID | Record |
|---|---|
| SEA-100231 | Hafiz Ng · Senior Consultant · Singapore · Application Management Services (Application Operations) · 0.6 FTE Mon/Wed/Fri · permanent · skills ITIL 4, ServiceNow, SLA Management |
| ENG-26-1042 | SEA-ENG-1042 "ERP programme 1" · Singapore Banking Group 1 · Sold · operate model · 11 May 2026 – 25 Jan 2027 · opportunity SEA-OPP-700000 · 2 roles, 1 open |
| ENG-26-1107 | SEA-ENG-1107 "Integration programme 66" · Philippines Government Group 11 · project model · 2 onsite days · opportunity SEA-OPP-700065 |
| SEA-102405 | **Ha Vy Pham** · removed entry-level record · Vietnam · seed skills Kubernetes/GitOps/Platform SRE. Her Skill Search profile adds **SAP BTP 0.5 years**. Speaks English, Vietnamese, Japanese |

**"Who has SAP BTP and is free 16h a week in December in Vietnam?"** (Scheduler starter)
- Answer: "1 people match SAP BTP with at least 16h free in every week (5 weeks, 2026-12-01 – 2026-12-31)."
- Row: SEA-102405 (Ha Vy Pham) · removed entry-level record · Vietnam · SAP BTP 0.5 · minimum 32 h free a week · 184 h free in the range.
- Source link: Skill Search, filtered to Vietnam and SAP BTP, 1–31 Dec, at least 16 h every week.
- The 23 Vietnam people whose seed skills include SAP BTP (Senior Consultants and Directors, e.g. SEA-102209 Ngoc Mai Bui, SEA-102509 Ha Vy Dang) are not free enough, so they don't match.

**SEA walkthrough (8 steps)**
| Step | Page | Uses |
|---|---|---|
| 1 Mei Ling Tan · Scheduler | /sea/dashboard | — |
| 2 Upload and repair the sample (change the red −1 to 16) | /sea/data | walkthrough sample file |
| 3 Fix two schedule exceptions | /sea/dashboard | overallocated person **SEA-100150 Deepa Foo** (Reduce to 40h); holiday clash **SEA-100008 Marcus Ong** |
| 4 Paste 12/14/16, save, undo, redo | /sea/master-schedule | **SEA-100005 Wei Jie Ng** |
| 5 Change High Win bookings to Sold | /sea/master-schedule | **SEA-ENG-1060 "Integration programme 19"** (first High Win project with hours) |
| 6 Propose a person on long bench | /sea/capacity-bench | **SEA-100081 Nurul Goh** |
| 7 Draft two follow-ups | /sea/utilisation-leakage | any two people |
| 8 Wei Ting Lim · SEA overview | /sea/overview | bench matrix country click |

**Ask Atlas starter questions and answers today (no-AI fallback)**
| Persona | Question | Answer now |
|---|---|---|
| Scheduler | Who has SAP BTP and is free 16h a week in December in Vietnam? | 1 match (Ha Vy Pham, see above) |
| Scheduler | What are today's alerts? | 31874 alert occurrences across the forecast window; 2862 current or overdue |
| Scheduler | Summarise the selected project. | Asks you to choose an engagement or give a project code |
| SEA RM Lead | How is SEA doing this period? | FY27 P6: actual utilisation 81.6%, forecast 82.5%; actual 276,172.8 h, forecast 372,442 h |
| SEA RM Lead | What are the top risks? | Same alert answer as above |
| SEA RM Lead | Compare utilisation by country this period. | Same FY27 P6 utilisation answer and table |
| SEA Admin | What are today's alerts? | Same alert answer |
| SEA Admin | Explain availability and utilisation. | Same FY27 P6 utilisation answer |
| SEA Admin | What changed recently? | 0 recorded schedule/role changes |

**Quick pills**
- Scheduler: Person snapshot · Who's free? · Today's alerts · Project summary · What changed this week? · Upload help
- SEA RM Lead: Person snapshot · How is SEA doing? · Top 3 risks · Compare countries · Leadership brief
- What changed this week? → "0 schedule/role changes in the current scope this week. 0 upload or saved batches across SEA."
- Person snapshot searches all 3,000 people by name or employee ID (e.g. SEA-100231, Ha Vy Pham).

**Upload templates**: the walkthrough sample uses the seeded people above. The other source templates (roles, timesheets, leave, HR, skills, holidays) use the same SEA-1xxxxx IDs and ENG-26-1042 to ENG-26-1291 project codes.

### 1.2 Full lists with counts (3,000 people, 250 engagements, 4,920 booking lines, 250 opportunities)

**Countries** — Singapore 650 · Indonesia 600 · Malaysia 550 · Philippines 450 · Thailand 400 · Vietnam 350

**Levels (in order)** — Analyst 249 · Consultant 502 · Senior Consultant 500 · Manager 500 · Senior Manager 498 · Director 498. No "Graduate" in SEA.

**Offering portfolios** — Technology & Transformation 1,802 · Human Capital 798 · Strategy & Risk 400

**Offerings (15 sub-offerings)**
| Sub-offering | People |
|---|---|
| SAP S/4HANA | 201 |
| Platform Reliability | 201 |
| Regulatory Risk | 201 |
| API & Integration | 201 |
| Organisation & Workforce Transformation (HC OWT) | 200 |
| Cloud Engineering | 200 |
| Data & AI Engineering | 200 |
| HR Technology | 200 |
| Supply Chain Planning | 200 |
| Finance Operations | 200 |
| Cyber Defence | 200 |
| Application Operations | 199 |
| Business Strategy | 199 |
| Organisation Design & Change | 199 |
| Workforce Strategy | 199 |

Skill Search offering filter shows 14 names: SAP, Finance Transformation, Supply Chain, AI & Data, Cloud, Application Management Services, Integration, Platform Engineering, Cyber, Workforce Transformation, HR Transformation, Organisation & Change, Strategy, Risk.

**Seed skills (39; people holding each)** — SAP S/4HANA 401 · Organisation Design 399 · Workforce Planning 399 · Change Management 399 · Financial Modelling 399 · Operating Model Design 398 · SAP BTP 201 · ERP Migration 201 · Kubernetes 201 · GitOps 201 · Platform SRE 201 · Basel III 201 · PDPA 201 · Data Governance 201 · MuleSoft 201 · Kafka 201 · API Design 201 · Azure 200 · AWS 200 · Terraform 200 · Python 200 · Databricks 200 · MLOps 200 · Workday 200 · SAP SuccessFactors 200 · HR Service Delivery 200 · SAP IBP 200 · Supply Chain Planning 200 · Oracle Fusion 200 · IFRS 17 200 · Zero Trust 200 · IAM 200 · SOC Operations 200 · ITIL 4 199 · ServiceNow 199 · SLA Management 199 · Process Mining 199 · Culture Transformation 199 · Skills Strategy 199.
Skill Search adds more skills (with years) to each person's profile, so it finds more people than these seed skills alone, as with Ha Vy Pham.

**Spoken languages (Skill Search)** — English 3,000 · Mandarin 839 · Malay 769 · Bahasa Indonesia 600 · Filipino 450 · Thai 400 · Tamil 395 · Japanese 369 · Vietnamese 350 · Cantonese 0 · Korean 0. The filter lists all 11. The people records themselves list English only.

**Activity types (booking lines)** — Training 1,447 · Billable 871 · Business development 868 · Firm initiative 867 · Proposal support 867

**Win bands** — Sold 100% · High Win 75% · Medium Win 50% · Low Win 25%
- Opportunities: Sold 63 · High Win 63 · Medium Win 62 · Low Win 62
- Booking lines: Sold 1,469 · High Win 1,211 · Medium Win 1,147 · Low Win 1,093
- Roles: open 250 · ended 250 · filled 166 · started 83 (749 in total)

### 1.3 Edge cases
| Case | Count today | Examples |
|---|---|---|
| Part-time | 600 (300 at 0.6 FTE Mon/Wed/Fri, 300 at 0.8 Mon–Thu) | SEA-100001 Jia Hui Tan 0.6 · SEA-100002 Arjun Lim 0.8 · SEA-100231 Hafiz Ng 0.6 |
| Several projects | 944 people on more than one project, up to 3 | SEA-100001 on ENG-26-1042, 1060, 1078 |
| Under 4h in some week | 69 people | SEA-100044, 100087, 100130, 100173, 100216 |
| Bench now (seeded ages 1–10 weeks) | 375 · by age: 1–2 wk 76 · 3–4 wk 76 · 5–8 wk 149 · 9+ wk 74 · over 4 weeks 223 | SEA-100073 Benjamin Iyer (10 wk) · SEA-100081 Nurul Goh |
| Over 40 billable hours | 3 people | SEA-100150 Deepa Foo · SEA-100299 · SEA-100448 |
| Part-day leave | 17 people | SEA-100008 Marcus Ong, SEA-100219, SEA-100430 … |
| Contractors (with contract end date) | 180 | SEA-100001 (ends 16 Aug 2027) |
| Transfers | 0 seeded (only appear after an HR upload or edit) | — |
| Leavers | 0 (no leaving dates in SEA; all 3,000 active) | — |

### 1.4 Tiles, charts and alert rules (values shown now)

**Dashboard & Alerts (Scheduler)**
- Demand · Sold 63 projects / 63 open roles · High Win 63 / 63 · Medium Win 62 / 62 · Low Win 62 / 62
- Open roles on Sold work 63 · On bench now 375 · Upcoming bench (6 weeks) 188
- Utilisation 90.5% YTD, 85.4% next 12 weeks · Available now 516.2 FTE, 353 part-time · Overallocated 3
- Alert queue 31,874. First item: Overdue demands (High) 45, oldest 10 days.

**Capacity & Bench** — Available Now 516.2 FTE · Available part-time 353 · On bench now 375 · Bench over 4 weeks 223 · Upcoming bench (6 weeks) 188 · Allocated at 80% or less 353. Bench age chart: 76 / 76 / 149 / 74. Table opens with Benjamin Iyer SEA-100073 (10 weeks).

**Pipeline & Role fill** — the same four win-band tiles · Open roles on Sold projects 63. Table starts ENG-26-1042 (Sold, 2 roles, 1 open, 144 h weighted).

**SEA overview (Wei Ting Lim)**
- Summary: "Utilisation is 1.3 points below forecast, mainly Vietnam Consultants." · "Actual utilisation meets the 80% target." · "223 people have been on bench over 4 weeks." · "63 open roles need filling on Sold projects." · "3 of 31874 open alerts are older than 5 days."
- Tiles: Utilisation YTD 90.5% (forecast 91.8% since w/c 11 May) · Forecast next 12 weeks 85.6% · Bench 12.5% (223 over 4 weeks) · Available Now 516.2 FTE · Open roles on Sold 63 · Open alerts 31,874 (3 older than 5 days).
- Charts: utilisation (26 weeks actual + 12 forecast, by country or level, 80% target line) · demand vs supply for the next 12 weeks (w/c 9 Nov: capacity 112,800 h, Sold 16,022.7, High 24,596, Medium 26,806.3, Low 25,929) · bench % by country and level (retired entry-level cohort ~50%, Senior Consultants and Senior Managers ~25%, others 0%) · leakage trend.

**Reports (FY27 P6, 19 Oct – 15 Nov 2026)**
| Country | Capacity | Actual h | Forecast h | Actual | Forecast |
|---|---|---|---|---|---|
| Singapore | 97,760 | 59,612.8 | 80,528 | 81.3% | 82.4% |
| Indonesia | 90,240 | 55,390.9 | 74,560 | 81.8% | 82.6% |
| Malaysia | 82,720 | 50,637.1 | 68,464 | 81.6% | 82.8% |
| Philippines | 67,680 | 41,592.2 | 56,008 | 81.9% | 82.8% |
| Thailand | 60,160 | 36,738.4 | 49,504 | 81.4% | 82.3% |
| Vietnam | 52,640 | 32,201.3 | 43,378 | 81.6% | 82.4% |
| **Total** | 451,200 | 276,172.8 | 372,442 | 81.6% | 82.5% |

Report tabs: Utilisation, Assignments, Demand by win band, Forecast vs actual, Availability and bench.

**Utilisation Leakage (last 4 weeks, w/c 12 Oct – 2 Nov)** — total shortfall 5,379.7 h · 657 people with a negative variance · average −18.3% · 1,281 rows.

**Master Schedule** — 3,000 people · 12 forecast weeks (w/c 9 Nov – 25 Jan) · first row Jia Hui Tan SEA-100001.

**Data** — no uploads. **Admin** — no changes recorded; 7 restricted fields plus practitioner remarks; holidays for all six countries.

**Alert rules (9) and hits now — total 31,874 (High 23,821 · Medium 8,053)**
| Rule | Threshold | Severity | Hits |
|---|---|---|---|
| Overdue demands | 0 days | High | 45 |
| Sold project gaps | 0 roles | High | 63 |
| Overallocated | 40 h | High | 30 |
| Bench with no firm bookings | 6 weeks | Medium | 3 |
| Extended bench | 4 weeks | Medium | 223 |
| Multiple soft bookings | 1 | Medium | 7,812 |
| Imminent high-win starts | 2 weeks | High | 24 |
| Overlapping bookings | 0 h | High | 23,659 |
| Leave or public holiday clash | 0 h | Medium | 15 |

---

## 2. AP

### 2.1 Resource Manager identities and books (date 12 Nov 2026, a Thursday)
| Identity | Books (access) | Today's books | All books |
|---|---|---|---|
| Lisa | Lisa's cross-practice book 40 (act) · Cross-practice ownership book 33 (act) | **67** | 67 |
| Rajesh Kumar | Cross-practice ownership book 33 | 33 | 33 |
| Hannah Lee | Cross-practice ownership book 27 | 27 | 27 |
| Siti Rahman, Andre Santos, Olivia Grant, Arjun Mehta | none | 0 | 0 |
| Natasha Reid | SAP 260 · Finance Transformation + Supply Chain 500 (Thu–Fri share) | 760 | 760 |
| Grace Ong | Finance Transformation + Supply Chain 500 (Mon–Wed, so view-only on Thursday) | 0 | 500 |
| Floating RM — Australia | SAP 260 + Finance/Supply Chain 500, covering Natasha's leave 9–13 Nov (act) | 760 | 760 |
| Floating RM — Singapore | Both books view-only; cover for Grace ended 11 Nov | 0 | 0 |
| Helen Park | SAP + Finance/Supply Chain, oversight only | 760 | 760 |
| Partner · Pod leader | GenAI + Databricks pods 38 (view) | 38 | 38 |
| National RM Admin | none | 0 | 0 |

Lisa's dashboard reads: "You are viewing 67 people. 33 are on the bench and 16 sold roles in this view still need names." The "My books" badge appears whenever a book comes from an assignment.

**Helen Park roll-up** — 2 books · 760 people · 682.0 FTE · RMs: Natasha Reid, Grace Ong
| Book | Headcount | FTE | RMs |
|---|---|---|---|
| SAP | 260 | 230.4 | Natasha (Mon–Fri) |
| Finance Transformation + Supply Chain | 500 | 451.6 | Grace (Mon–Wed), Natasha (Thu–Fri) |

**Who sees Admin** — only the RM Lead (Helen Park; SEA Wei Ting Lim) and National RM Admin (National RM Admin; SEA Jun Hao Chen). Hidden for Practitioner, RM, Floating RM, EM, PM, Partner, Coach and Pursuit Lead (the Regional Managing Partner counts as Partner).

**RM dashboard tile defaults** — RM: My resources, Bench, Open demand, Needs action · Floating RM: Needs action across the portfolio, Books needing help, Open demand unfilled · RM Lead / National RM Admin: My resources, Bench, Availability FTE, Needs action · Pod leader: My pods' people, Pod availability, Roles to staff. There are 22 tiles in total to choose from.

### 2.2 Persona home tiles (now)
| Persona | Home tiles and headline |
|---|---|
| **Rob, Regional Managing Partner** | Core AP utilisation 67.7% (▼7.3 pp vs 75% target) · Projected margin 36.6% (▲1.6 pp vs floor) · Core AP pipeline 40.5 FTE · Independence breaches 1. Country ranking: Philippines 61.1% (Critical), Thailand 66.2%, Malaysia 67.1%, Indonesia 67.1%, Vietnam 70.6%, Australia 71.7% (all Critical), Singapore 73.9% (Watch). Largest shortage: Australia 1.7 FTE. 3 active secondments. No leadership decisions waiting. |
| **Kevin, Offering Lead** | "41 items need your approval…" · Utilisation 75.2% · Bench days 504 · Chargeability 80.9% · Time to staff 11.0 days (Sep 2026). At a glance: closing opportunities 20 · rolling off 27 · approvals 41 · 15 practitioners with open capacity · 20 soft-bookings running down |
| **Susan, Engagement Partner** | "9 soft-bookings expire within 48 hours…" · Projected margin 38.3% · Chargeability 80.9% · Time to staff 11.0 days · Approvals decided 39 · 6 roles unstaffed · 1 client constraint not met (Clearance) · 1 upcoming handover |
| **James Okafor, Partner** | People in my Offering 33 · On bench now 9 · Bench next 2 weeks 9 · Open roles 9 · Pending approvals 0 · pursuits: Finance Transformation Bid (Bank A, OPP-901201), Finance Operations Modernisation (Utility J, OPP-901202) · pods: SAP Finance 6, No pod 23 (9 on bench), Close & Reporting 4 |
| **Marcus Tan, Engagement Manager** | Team size 60 · Open roles 10 · Roles at risk in 6 weeks 16 · Blended margin 34.2% (+1.1 vs 33.1% sold) · Chargeability 83% · 5 engagements: Bank A, Insurer D, Retailer E, Statutory Board B, Telco C |
| **Aisha Rahman, Coach** | 8 coachees, 5 with something to raise (Siti Tan, Anand Low, Samantha Heng, Faizal Ong, Lydia Binte Yusof, Yong Sheng Heng, Samantha Tan, Cheryl Goh) |
| **Sarah Wong, Pursuit Lead** | 8 live pursuits, PU-001 to PU-011 (e.g. PU-001 Core Banking AMS Renewal, Bank A) |
| **Lisa, Resource Manager** | My resources 67 · Bench 28 · Open demand 22.6 average weekly FTE (Sold 10.5, Pipeline 12.1) · Needs action 21 |
| **Jane, Practitioner (P-061)** | Current allocation 70% on Network AI Operations · Bench days ahead 18.9 · Matching open roles 2 · My applications 0 · Utilisation YTD 83% vs 78% target |

The seed calculation (without the browser) gives other values for Kevin (71.4% · 18 bench · 6 approvals · 15.6 demand) and Susan (33% margin · 62% burn · 93% chargeability · 0 open roles). The values above are what the screen shows.

### 2.3 Help > Scenarios (9)
The scenario sandbox adds these people: **Alex Chen · PM** (P-SCENARIO-PM, Manager) · **Nadia Lim** (P-SCENARIO-TEAM, Senior Consultant) · **Priya Das** (P-SCENARIO-RTW) · **Daniel Lee · six clients** (P-SCENARIO-SIX, Manager) · **Mei Wong** (P-SCENARIO-LEAVE, Consultant). All are in Singapore, AI & Data, with RM Lisa, Offering Lead Kevin and coach Aisha Rahman.
It also adds these engagements: **ENG-SCENARIO-BANK "Bank A · delivery programme"** (Partner Susan, EM Marcus Tan, 40% sold margin) plus advisory work for Insurer D, Statutory Board B, Telco C, Retailer E and Logistics K.

| # | Scenario | Persona | Uses |
|---|---|---|---|
| 1 | Upload a pricing tool and create demand | Marcus Tan (EM) | ENG-SCENARIO-BANK |
| 2 | SC–M M&A uplift from HC OWT on CR-02 | Marcus Tan | Bank A, CR-02, HC OWT Senior Consultant/Manager candidates with M&A |
| 3 | Two benched people for next week's Finance bid | James Okafor (Partner) | Daniel Lee and Arjun Ismail (Lisa's Singapore Finance people) |
| 4 | Shift Bank A three weeks, except the PM | Marcus Tan | ENG-SCENARIO-BANK, Alex Chen · PM kept in place |
| 5 | Find availability in four months and save an RFP team | Marcus Tan | Talent Search: 8 weeks at 50% |
| 6 | Susan extends the team for Phase 2; fit to budget | Susan | ENG-SCENARIO-BANK |
| 7 | Six-month Mon/Wed/Fri return-to-work pattern | Lisa | Priya Das (P-SCENARIO-RTW), Tuesday booking |
| 8 | Plan a six-client practitioner's week | Lisa | Daniel Lee · six clients, 40 h maximum |
| 9 | Four weeks of January leave and clash resolution | Lisa | Mei Wong (P-SCENARIO-LEAVE), January soft-hold |

---

## 3. Differences found (not fixed)
1. **Lisa's headcount is 67, not 72.** Her two books hold 40 and 33 people, and 6 people are in both.
2. **Ha Vy Pham isn't a seeded SAP BTP person.** She is SEA-102405 with Kubernetes skills. She matches only through her derived Skill Search profile (SAP BTP 0.5 years), and she is the only December match in Vietnam.
3. **SEA-100231, ENG-26-1042 and ENG-26-1107 aren't hard-coded anywhere.** They exist because they come from the generated sequence.
4. **The alert total (31,874) is very high,** mostly from Overlapping bookings (23,659) and Multiple soft bookings (7,812).
5. **Several Ask Atlas pills give the same utilisation summary** in the no-AI fallback: Who's free?, Project summary, Compare countries and Leadership brief all start with the FY27 P6 utilisation sentence.
6. **SEA has no transfers or leavers** in the seed data.
7. **Cantonese and Korean show in the language filter, but nobody speaks them.**

---

## 4. After the SEA lightening (Demo is now the default)
Checked on 12 Nov 2026 against sections 1.1–1.4. AP sections are unchanged (Lisa still sees 67 people).

| Item | Demo (500) | Scale test (3,000) |
|---|---|---|
| People / engagements | 479 / 60 | 3,000 / 250 |
| Open alerts (dashboard queue = overview tile = summary) | 131 | 450 |
| Alerts by rule (Demo) | Overdue 23 · Sold gaps 19 · Overallocated 3 · Bench no firm 3 · Extended bench 39 · Multiple soft 25 · High-win starts 7 · Overlapping 11 · Leave/holiday clash 3 | — |

- Every skill, sub-offering, level, country, activity type and win band from 1.2 is still present. Spoken languages are present except Cantonese and Korean, which had no speakers before either.
- The named people (SEA-100001, -100002, -100003, -100005, -100008, -100073, -100081, -100150, -100231, -102405 Ha Vy Pham) keep identical bookings. ENG-26-1042, -1060 and -1107 are kept.
- The SAP BTP in Vietnam starter still returns only Ha Vy Pham, with the Skill Search link.
- All the edge cases are kept: part-time, 3-project people, under 4h a week, bench ages 1 to 10 weeks, over 40 billable hours, part-day leave and contractors. Transfers and leavers stay at 0.
- Alerts are now one per person or role, per rule and engagement, listing all affected weeks. The old 31,874 came mostly from tiny rounding remainders (e.g. 40.00000005h) counted as overlaps on every day and week.
- In both sizes, extra concurrent bookings are now mostly Sold, so "multiple soft bookings" is a real exception. The named people keep their original mix.

## Retired-level removal (19 Nov 2026)

The original entry-level practitioners, including SEA-100001, SEA-100073 and SEA-102405 (Ha Vy Pham), and their dependent records have been deleted. Earlier historical figures above are not current totals. The full SEA roster remains 3,000 with new Analyst/Consultant identities; the six supported SEA levels begin at Analyst.
