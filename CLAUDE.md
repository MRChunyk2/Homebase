# Homebase — Advance Psychotherapy Practice

Internal staff app (roster, capacity, HR, payroll) for Advance Psychotherapy.
Live at https://advance-intranet.web.app · Firebase project: `advance-intranet`.

## Current state (Nov 10, 2026) — read this first
_Where this section and older notes below disagree, this section wins. The dated sections further down are the change log._

**Menu (left nav, role-gated by `canSeePage` + Roles & permissions)**
- **My Homebase:** My Homebase (widgets: Site & emergency, Needs your attention ticker, Your capacity, Clinical Profile for Intake, My office, Meeting & admin time, Practice calendar, Latest news, Suggestion box) · My Team (Supervisor+) · Clinical Profile for Intake · Office Bookings (hidden for Format = "Virtual Only").
- **Clinical Corner:** Capacity Dashboard · Discharge & Transfer (coming soon) · Clinical Policies & How-To Manuals · Paperwork & Templates · eCANS (coming soon) · Therapy Thrive (coming soon) · Learning & Reference.
- **HR Hub:** Roster (Supervisor+, scoped) · My Employee File · HR Dashboard (Supervisor+) · Onboarding (admins) · Meeting and Admin Time · Pay Period Snapshot · Employee Handbook.
- **Recruitment** (admins): Recruitment Dashboard · Candidate Management.
- **Admin Logistics:** Homebase Settings (Practice alerts · News & announcements · Events calendar · Office settings · Roles & permissions · Bulk record upload · Payroll Settings [Super Admin]) · Supply Ordering (admins) · Leadership Dashboard · Payroll Processing (Super Admin) · Intake Finder · Report Center (coming soon).
- Old addresses redirect: `#meetings-hr` → Payroll Processing › Meeting & Admin Time; `#coderules` → Homebase Settings › Payroll Settings; `#ceu-upload` → Homebase Settings › Bulk record upload; `#clin-howtos` → Clinical Policies (How-To tab).

**Main modules in `public/index.html` (function prefixes)**
- `ppu*` Payroll Processing (5 steps: upload Valant CSV → verify staff links → approve meetings/groups/reimbursements → close → Paychex CSV); `PR.*` shared payroll engine; `cr*` Payroll Settings; `ps*` Pay Period Snapshot. Payroll Review page is gone but its `pr*` code stays — `prOpenSheetForPP` (Capacity Dashboard pay-sheet link) still uses it.
- `mtg*` Meeting and Admin Time (staff) — every staff entry needs payroll approval; group sessions (`isGroup` type) live in the same `meetings` collection.
- `ob*` Office Bookings, `obs*` Office settings · `ip*` Clinical Profile for Intake · `if*` Intake Finder · `cap*` Capacity Dashboard · `cl*` My Team · `home*`/`hcal*` My Homebase · `hbm*` Homebase Settings · `sa*` staff alerts (realms, billing client codes, hard stop) · `ceuUp*`/`bulk*`/`docsListHtml` Bulk record upload + Employee File documents · `lib*` manuals · `perm*`/`hbCan` roles & permissions.
- Startup helpers `seedSuperAdmins` / `promoteOnboardingToActive` are self-running (IIFEs) — not dead code; don't remove.
- Styles: one site-wide tab style (`.hb-tabs` / `.hb-subtabs`, option D); several modules inject their own CSS (`ppuCss`, `ipCss`, `mtgCss`, `obCss`, …).

**Data**
- Firestore collections in use: staff, staffPrivate, staffCredentials, photos, userRoles, applications, availability, onboarding, onboardFiles, staffFiles, staffAlerts, meetings, officeBookings, intakeProfiles, panelAvail, reviews, library, libSignoffs, libSignatures, refLibrary, refLibraryFiles, payrollConfig, payrollPeriods, payrollImports, payrollRows, payrollSnapshots, payrollPaid, payStatements, kv.
- Main kv keys: app_staff, app_config, app_roles, app_perm_roles, app_photos, app_recruit, app_comp_checklist, app_comp_data, app_payroll_detail(_YYYY), app_clinical_hours, app_practice_stats, app_team_stats, app_code_guide, app_events, app_news, app_practice_alerts, app_office_rooms, app_office_cfg.
- `suggestions` collection: Suggestion box entries {text, cat, anon, name, sid, at, status new/read/done, note}; anyone creates, only Super Admins read (Homebase Settings → 📬 Suggestions; new ones show in their Needs your attention).

**Testing / safety net** — `Claude outputs/cleanup/`: `sweep.js` (every page × 5 role views: JS errors, blank pages, odd text) and `flows.js` (13 key flows) run against the preview build; `compare.py` diffs two sweep results; baseline + per-batch results are saved there. Restore point before the cleanup: git tag `pre-cleanup-2026-11`.

**Known gaps (not bugs introduced by the cleanup)**
- Office Bookings approvals rely on CTMs having the **Supervisor** access level (rules allow Supervisor+ to approve); a CTM left at Therapist level can see but not approve.
- Homebase Settings sections are writable only by Admins at the database level, even if a custom role is given "Manage Homebase content".

## Architecture

- **`public/index.html`** — the entire app: one self-contained HTML file (UI + logic).
  All edits to the app happen directly in this file.
- **`public/apply.html`** — public job-application form (no sign-in; writes to
  the `applications` collection).
- **`public/avail.html`** — public interview-availability picker (tokenized link).
- **`public/onboard.html`** — public new-hire onboarding portal (tokenized link;
  data in the `onboarding` collection; uploaded files in Firebase Storage under
  `onboarding/{token}/…`, 10 MB each. Older uploads are base64 docs in `onboardFiles`).
- **Data lives in Firestore, never in this repo.** The app boots behind Google
  sign-in (restricted to @advancepsychotherapy.org) and loads everything through
  the `window.storage` engine in the `<script type="module">` block at the bottom
  of index.html.
- **`firestore.rules`** — server-side access control (the real permissions;
  the in-app "Roles & Permissions" page is just the UI for it). Staff records are
  split across collections: `staff` (roster, all staff read), `staffPrivate`
  (address/DOB — self + admins), `staffCredentials` (CAQH/PECOS logins — admins
  only), plus `photos`, `userRoles`, `staffFiles`, `applications`,
  `availability`, `panelAvail`, `onboarding`, `onboardFiles`, `meetings`,
  `reviews`, `library` (articles shown on Clinical Manual, Clinical
  How-Tos, and Employee Handbook — split by `cat`; the two manuals, `cmanual`
  and `manual`, are Super Admin–only and shown as a book with sign-offs),
  `libSignoffs` + `libSignatures` (manual sign-off rounds and signatures),
  `intakeProfiles` (Clinical Profile for Intake, one per clinician),
  `refLibrary` + `refLibraryFiles` (Learning & Reference and Paperwork &
  Templates items and their uploaded files), Payroll Review (Super Admin only:
  `payrollConfig`, `payrollPeriods`, `payrollImports` + `payrollRows` — the
  Valant export with patient names/notes stripped — and the create-only
  `payrollSnapshots` + `payrollPaid` for closed periods (now written by Pay Period Upload, see
  below), plus `payStatements` —
  one read-only pay-period sheet per employee, readable by that employee: hours and
  FFS units only, no FFS dollars, clients by code only; shown on HR Hub → Pay Period
  Snapshot, where only $25/hr meeting time shows dollars), and `kv/*` blobs
  (tiered by key).
- **`storage.rules`** — Firebase Storage access control. The project has been on
  the Blaze plan since Sept 23, 2026; Storage is enabled (bucket
  `advance-intranet.firebasestorage.app`). **Uploaded file bytes go to Storage;
  their metadata (name, size, type, uploader, date, Storage path) stays in
  Firestore.** Paths: `refLibrary/{fileId}/{name}` (library files, 20 MB; admins
  write, all staff read), `staffFiles/{staffId}/{fileId}/{name}` (CEU certificates
  and Employee File documents, 20 MB; that person + admins), `onboarding/{token}/…`
  (new-hire portal, no sign-in, 10 MB). Rules read roles from Firestore
  `userRoles` via cross-service `firestore.get()`. Never base64 a file into a
  Firestore doc again — Firestore's 1 MB per-document limit is why the old cap
  was ~650 KB. Older base64 files (`b64` / `data` fields in `refLibraryFiles`,
  `staffFiles`, `onboardFiles`, staff `_files`) are still read by `fileOpen()`.
  Avatar `photos` stay in Firestore (160 px, small).
- **`build/`** — historical record of the June 2026 migration that split the data
  out of the original single-file app. The transform reads a source file that is
  not in this repo; do not re-run it. Reference only.

## Navigation (Oct 2026 reorg)

Five sidebar sections: My Homebase · Clinical Corner · HR Hub · Recruitment ·
Admin Logistics. Nav items carry `data-page`; `applyRoleVisibility()` hides
items via `canSeePage()` and hides any section left empty. Placeholder pages
("Coming soon") are listed in `PLACEHOLDERS`. New roles from the spreadsheet
(Prac Ops, Director, CTM/CPM) are NOT built yet — still therapist /
supervisor / admin / superadmin.

Nov 2026 changes: **Leadership Dashboard** moved to Admin Logistics (admin only). New
My Homebase page **My Team** (page id `clin-leadership`, `renderClinLeadership`, `clScope`): Admins / Super
Admins / Senior Leadership see every team (team picker); CTMs and Program Managers see their
whole team plus their supervisees broken out (flagged "other site"); Clinical Supervisors /
Supervisors see their supervisees (Supervisor field, overrides, and Reports To). Tiles, alerts
(tier review, behind, licenses ≤60 days, leave/offboarding/ramping) and insights.
Alerts are grouped **by person** in three bands (Needs action / Keep an eye on / FYI), each
person's alerts as chips. Note status YTD per person (signed ≤3 days %, avg days to sign,
unsigned at close, no-show %) comes from `kv/app_team_stats` = {ppId:{staffId:counts}} written
by `ppuSaveTeamStats` when a pay period closes (counts only — no clients, dates or pay; rules:
Supervisor permission level and up). Note alerts: unsigned ≥1 (FYI) / ≥5 (watch); <80% on
time (watch) / <60% (action); no-show ≥10 pts above practice (FYI). "Your team vs the
practice" card compares attainment, on-pace %, clinical hrs per clinician per pay period and
the note/no-show measures (`clYtd`, `clRates`, `clLoadStats`; cache `CL.stats`, reset on page open).
**My Homebase is personal at every permission level** (no practice-wide alerts): Needs your
attention, Your capacity, Meeting & admin time (`homeMeetingsHtml`), Your Team Site, Emergency
quick reference by site (`homeEmergencyHtml`, site picker), quick links, announcements, and
a collapsed suggestion box. **Performance Reviews are hidden** (`HB_REVIEWS_HIDDEN`). Manuals:
"Clinical Policies Manual" + "Clinical How-To Manual" (eCANS bookmarked under How-To, removed
from nav). License alerts read the profile's `Lic Exp Date` first. Differential/bonus
eligibility: profile field `Diff Bonus Eligible` (Yes/No/blank = default: not eligible for
supervisor/CTM/PM/Senior Leadership roles and salaried staff — `payEligible`); ineligible staff
are tracked but paid $0 on Pay Period Upload and their snapshot doesn't mention it.

**Custom roles** (Roles & Permissions → Custom roles, `renderPermBuilder`, kv/app_perm_roles):
a role = an access level (therapist/supervisor/admin/superadmin — still what the server allows,
synced to userRoles via ROLE_MAP when a Super Admin assigns people) + the pages it shows + its
abilities (`hbCan`: edit-profiles, see-files, see-comp, edit-library, manage-permissions).
`canSeePage` checks the viewer's custom role first, else `canSeePageBase` (the built-in rules).
Visibility only — firestore.rules are unchanged; the builder flags pages/abilities the chosen
access level can't load. Super Admins always keep the full view; only a Super Admin can create
or assign a Super Admin–level role; "Manage roles & permissions" can be delegated.

## Capacity math (Capacity Dashboard)

Goals are built day by day from the capacity year start (`capGoalTo`): 1140 × (Weekly
Capacity ÷ 25) ÷ 364 per day × new-hire ramp (25/50/75/100% in 15-day steps), and 0 on leave
days, before hire, and after the term date. Timeline data lives on the `staff` record (dates
only, no reasons): `_capHist` [{from, weekly}] (Weekly Capacity changes — earlier days keep
the old pace), `_leaves` [{start, end}], `Notice Date`, `Term Date`. They're entered from the
profile edit form when Status / Weekly Capacity changes, or fixed in the admin
"Capacity adjustments" card on a clinician's dashboard. Unadjusted staff keep the even
quarter checkpoints (¼, ½, ¾, full). Capacity-tier review warning: catch-up > 12 extra
hrs/week over the next 90 days (full-time → step down a tier; part-time → seek supervision).

## Pay periods

The official 2026–2028 pay-period calendar is hard-coded in `APP_PAY_PERIODS` (verified by
HR; never changes) and drives `ALL_PPS` (index 0–25 = 2026 = the capacity year's data index).
Every pay-period menu shows past periods and at most 3 months ahead (`APP_PP_AHEAD_MONTHS`,
`appPPInMenu`). Payroll Review periods are created by picking from this calendar.

Capacity years reset on PP YYYY-01 (`CAP_YEAR`, `CAP_YEAR_START`, `CAP_PP_OFFSET`): the year is
the one today's pay period belongs to; admins can open an earlier year from the year picker
(Capacity Dashboard / Payroll Processing — per browser tab via sessionStorage, reloads the
page). Each year has its own stores: 2026 = kv/app_clinical_hours, app_group_hours,
app_payroll_detail; later years append `_YYYY` (`capStoreKey`). firestore.rules gives
`app_payroll_detail_YYYY` the same Super Admin–only tier as `app_payroll_detail`.

## Pay Period Upload + Payroll Settings (Service Code Workbook) (Nov 2026)

Replaces Payroll Review and Payroll Processing (their nav items are gone; old code still in
the file, unused). Admin Logistics → **Payroll Processing** (was Pay Period Upload) (`renderPPU`, Super Admin): pick an
official pay period, upload that period's Valant appointment export (rows outside the period
are ignored; patient NAMES are never stored — only the client code in parentheses), review
every employee, correct rows (exclude / change code / not a duplicate — reason required),
link Valant ProviderIDs to staff, then close. All math comes from **Payroll Settings (Service Code Workbook)**
(`renderCodeRules`) — the "Cap Hours Formula for Homebase" sheet, editable and versioned in
`payrollConfig/codeRules` (seeded from the sheet with 11111 = paid no show: 1 FFS hr, 0
clinical; 11112 = unpaid no show: 0/0; SUP PAID = "Paid Supervision": 1 FFS hr, 0 clinical;
SUP UNPAID = "Unpaid Supervision": tracked count only). Per appointment: category hours = % of FFS; clinical
credit = Clinical Hours Count for Cap (no-shows always 0); differential = 1 per appointment
when the rule allows it AND it starts ≥ 5 PM Mon–Fri or any time Sat/Sun (add-ons never add
one); additional comp from the sheet ($ per unit); bonus = clinical hrs over 50 × $20 (pay
settings on the rules page). No FFS rates anywhere: FFS is reported as hours ("Total FFS hours
for Paychex" = categories + paid no shows + paid supervision + FFS-rate meeting time). Meeting and Admin Time is
included and marked PAID on close. Closing writes an immutable snapshot
(`payrollSnapshots/ppu_<PP>_v<n>`: rules version, links, corrections, results), publishes
`payStatements` (kind 'ppu', shown on Pay Period Snapshot — hours only, $ only for $25/hr
meetings), and writes each employee's clinical hours into the Capacity Dashboard for that
period (group factor no longer applied — the sheet sets each code's credit). Reopen = new
version. Storage reuses the existing Super Admin–only payroll collections (no rules change).
Closing also saves a no-names practice aggregate per pay period to `kv/app_practice_stats`
(all staff read). The Capacity Dashboard's **Progress this year** card (`capProgressFill`,
replaced the "Sessions by Type" placeholder) shows notes signed, signed within 3 days, avg
days to sign, no-show rate, evening/weekend share, clinical hrs per pay period and sessions
by type — the clinician's own numbers from their payStatements (self + Super Admin), each
compared with the practice average.

## Hard rules

1. **Never commit staff data.** No names-with-PII, addresses, DOBs, credentials,
   pay data, applicant records — in code, comments, tests, or fixtures. All data
   belongs in Firestore. The `seed/` directory is git-ignored on purpose; leave
   it that way.
2. **Always pull before making changes — a hard stop, not a suggestion.**
   Two people (Will, Michael) push to `main`, and edits often rewrite
   `public/index.html` wholesale, so building on a stale copy silently erases
   the other person's commits (this happened Aug 18 – Sep 23, 2026: four of
   Will's fixes were overwritten and had to be re-applied from git history).
   Every working session, in order:
   1. Pull in GitHub Desktop (or `git pull`) FIRST.
   2. Only then edit — and edit the freshly pulled copy, never one saved
      before the pull.
   3. Commit + push promptly once the change is verified. On Michael's side,
      pushing is not optional polish: it is the only road to the live site
      (see Publishing).
   Never restore an old git stash over current files, and never commit stray
   duplicates (`*-1.html`, `*-1.rules`, screenshot folders) — delete them.

## Publishing

Michael cannot deploy. The site goes live through this chain, and only this
chain:

1. **Michael**: edit (Cowork writes into this folder) → commit → **push**.
2. **Will**: pull → deploy from his machine:

```bash
firebase deploy --only hosting,firestore:rules --project advance-intranet
# when storage.rules changed:
firebase deploy --only hosting,firestore:rules,storage --project advance-intranet
```

- There is no auto-deploy: pushing to GitHub does NOT publish by itself, and
  nothing on Michael's machine publishes. A change is live only after Will
  pulls and deploys it.
- When a change touches `firestore.rules` (new collection, permission change),
  say so in the commit message so Will knows the deploy must include
  `firestore:rules`, not hosting alone. Same for `storage.rules` → `storage`.
- Unsaved-changes guard (`hbConfirmLeave`, site-wide): typing in an edit form marks
  it unsaved and navigation/closing a record/closing the tab asks first. New edit
  forms must be covered by `HB_EDIT_MATCH` (ids/containers) or they won't be guarded.
- Theme follows the Advance Psychotherapy brand kit: Deep Navy #122B67 (sidebar,
  headers, primary buttons) + Teal #18A9B6 (active/highlight) + white; Coral
  #E46756 / Orange #F2A54B / Aqua #5EBAC8 only as small accents; Montserrat for
  headings, Open Sans for body. No off-brand colors. Exception — the SIDEBAR is
  "dusty navy" (#3a4a6b, light text, emoji icons, no accent colors; only the
  section headers are emphasized), by Michael's request.
- index.html is one huge file with two script blocks and sign-in wired at the
  very end: an uncaught top-level error stops everything after it (this once
  took the site down). New code goes in functions with try/catch — no top-level
  work.
- Verify changes on the deployed site after Will's deploy (sign-in works on
  localhost too, serving `public/` locally).

Two collaborators (Will, Michael) push directly to `main`; no branch workflow.

**Clinical Profile for Intake — Diagnostic Realms & Exclusions (Nov 2026):** scale is
Experience / confidence level Low · Moderate (default, unmarked) · High, plus Prefer not to
treat (stored "low" | "" | "exp" | "no"; old "cert"/"spec" read as High — certifications live
on the Modalities step). Identity-based items (`IP_NO_DECLINE`: LGBTQ+, Transgender /
Nonbinary, BIPOC, Religious / Spiritual, Neurodivergent Adults, Gender Identity Exploration)
can't be declined; old "no" marks on them are cleared on read and ignored by the finder.
Low = −1.5 score + a warning in the finder (not an exclusion). Renames via `IP_RENAMED`
(Religious / Spiritual incl. spiritual abuse; Eating Disorders; ARFID spelled out); "Recent
Violence" split into victim / perpetrator via `IP_SPLIT` (old mark copies to both).

**HR Dashboard** is hidden from the Therapist level (`canSeePageBase`). **Built-in levels are
editable** (Roles & Permissions → Roles & page access): a Super Admin can change the pages and
abilities of Therapist / Clinical Supervisor / Admin; stored as `base` in `kv/app_perm_roles`
and applied through `permViewerRole()` (custom role first, then the edited level, else the code
defaults in `canSeePageBase`/`hbCan`). "Reset to default" deletes the override. Super Admin is
never editable. Visibility only — server rules still follow the access level.

**My Team view switch (all-teams level):** View = My supervisees (default when you have any) ·
All teams · a team (`CL.team` '__mine' | '__all' | team code; `clSetTeam`, remembered in
localStorage `hb_myteam_view`). Alerts, tiles, comparison card and tables follow the view.

**Nov 2026 — Payroll Processing / Pay Period Snapshot layout:** "Pay Period Upload" page renamed
**Payroll Processing** (page id still `ppu`); its period menu is grouped by year (the practice YTD graphs were removed at Michael's request; `ppuFillYtd` is unused). Pay Period Snapshot: navigator (‹ Newer / menu grouped by year /
Older › / Find by date — `paySnapStep`, `paySnapFindDate`) replaces the chip wall; statement
(`ppuStatementHtml`, styles `psCss`) = three colored bands: **Compensation for Clinical Hours and
Credits towards Capacity** (navy: Clinical Hours Credited, FFS Hours Paid = sessions + paid
no-shows, paid/unpaid no-shows, FFS hours paid by service type) → **Differentials and Bonuses**
(orange #F2A54B: Evening/Weekend One-Hour Sessions, Over 50 Clinical Hours in a PP, CANS &
Additional Clinical Comp units, Anniversary Bonus placeholder — "Coming soon") → **Paid Time,
Supervision and Meetings** (teal: supervision paid/unpaid, meetings & admin at $25/hr and at FFS,
meeting list, all-FFS total line). The Appointments list (collapsed, `.ps-appt`) sits inside the navy clinical band. Units: hours always "0.00 hrs",
counts "n session(s)"/"n unit(s)" → Appointments (collapsed). The two
sections are distinct colored bands (`.ps-band.clin` navy, `.ps-band.paid` teal). No charts on the
snapshot (removed at Michael's request); `psBarChart` is used only by Payroll Processing's YTD.
Snapshot ↔ Capacity Dashboard: prominent buttons both ways (`paySnapToCapacity`, `paySnapGo(sid)`).

**Payroll Settings** (was Service Code Rules; page id still `coderules`): tabs **Differentials &
Bonuses** (`crSettingsHtml`: differential $/session, weekday evening start, weekends toggle
`settings.weekends`, per-code "When it earns the differential" = Evenings & weekends | Any time
→ row field `diffAny`, one-click "60-min private-pay codes (incl. EMDR) → Any time" via
`crIsPP60`/`crMarkPP60`; over-threshold bonus threshold & $/hr; CANS & additional comp $/unit per
code; Anniversary Bonus placeholder) · **Service Code Workbook** (the editable sheet) · **Version
history**. All of it saves as one versioned `payrollConfig/codeRules` doc. Engine: a line earns the
differential when its code has `diff` and (`diffAny` OR weekend (if `weekends`) OR start ≥ eveStart).
CSV export adds a "Differential Any Time" column; import keeps existing `diffAny` if the column is absent.

**Anniversary bonus:** $`annivRate` (default 100) × years at APP, paid in the first pay period that
starts after the hire-date anniversary (`ppuAnnivFor`; hire date = profile 'Date of Hire'; Feb 29 →
Feb 28; not paid if Term Date is before the pay period). Everyone gets it — not tied to the
differential/bonus eligibility flag. Settings: `settings.anniv` on/off + `annivRate` (Payroll
Settings → Differentials & Bonuses, with a "Coming up" list). Engine sets `E.anniv` {years,c,date,hire};
`R.annivs` lists everyone due that period (card on Payroll Processing flags people not in the
Valant upload so Payroll adds them in Paychex by hand); CSV has Anniversary Bonus years/$; the
snapshot's Differentials and Bonuses band shows it.

**Snapshot $ for differentials & bonuses:** statements now carry diffC / bonusC / addC (cents) and
diffRate / bonusRate. `psMoney(S)` reads them (older statements fall back to hours × rate; CANS $
unknown → "—"). Differentials and Bonuses band shows $ per tile; "This pay period" and "Year to date" totals sit
in the orange header (`.ps-bht`; opt.ytd = that year's statements through the selected one). `ppuUsd` now
formats with thousands separators.

**My Homebase is all widgets (Nov 2026):** Quick Access removed. Rows: (1) **Your Site & Emergency**
(left: site, weather, team leads, emergency numbers with a site picker — `homeEmergencyInner`) +
right column = **Needs your attention** ticker (critical items pinned; the rest show 3 at a time and
rotate every 7s, pause on hover, Next / Show all — `homeAlertsClamp`/`homeAlertsStep`) with Your
capacity · Meeting & admin time under it; (2) **Practice calendar**; (3) **Latest Practice News and
Updates** + Suggestion box. Sleek pass: flat cards (8px radius, 1px border, 3px brand-color top line
via --acc), one neutral header band, no emoji chips (`.hs-ic` hidden), small radii everywhere.
**Staff alerts:** Employee File → "🔔 Issue alert" (`saOpen`; capability `issue-alerts`, Super Admin
by default, grantable in custom roles/levels). Firestore `staffAlerts` {sid,title,msg,level
critical|important|info,due,issuedBy,issuedAt,status open|done,ackAt,ackBy} — RULES: admins
read/write; the employee reads own and may only set status 'done'. Shown first in Needs your
attention (`#home-adminalerts`, `homeLoadStaffAlerts`); critical = red + pinned + card top line
turns red; employee clicks "Mark done". **Practice calendar**
(`homeCalendarHtml`/`hcalPaint`/`hcalLoad`). Events in `kv/app_events` = {events:[{id,title,
date,end (multi-day),allDay,start,endTime,location,desc,scope:'all'|teamCode,…}]} — everyone
reads, Admins/Super Admins add/edit/delete (kv default tier; no rules change). Practice-wide events
show to all; team events to that team; Admins see all with a team filter. Month grid (dots: teal =
practice-wide, orange = team) + "Coming up" (45 days) or the picked day. A Google Calendar feed
can merge into HCAL.events later (same shape).

**Employee File layout (admins only):** a row under the header (`profileAdminBarHtml`, `#m-adminbar`,
PF_MODE 'menu') with **Alerts & flags** on the left (`pfLoadFlags`: open staff alerts — click to manage —
plus automatic flags: license lapsed/expiring ≤60 days, on leave / offboarding / onboarding, missing
items, capacity tier review / behind) and one **⚙ Admin actions ▾** menu on the right holding everything:
Record (Edit record, Change photo, Delete record…), Alerts (Issue / Manage), Employment & capacity
(capacity change, leave dates, offboarding dates), Files & records (Training & CEU, Non-Private Docs,
Comp & Benes tabs), Go to (Capacity Dashboard, Clinical Profile for Intake, Pay Period Snapshot), Access
(level, "Change access level…", See Homebase as this person, All roles & permissions). Items show only
when the viewer has that ability. Therapists/supervisors see no row. Tabs unchanged.

**Homebase Settings (Admin Logistics; page id still `admin`, nav "🛠️ Homebase Settings"):** where
admins update what employees see. Tabs (`HBM.sec`, `hbmShell`, `hbmGo(sec)`): **Practice alerts**
(kv `app_practice_alerts` {items:[{id,title,msg,level critical|important|info,link,start,end,
aud:{type all|teams|groups,teams,groups}}]} — shown in Needs your attention (`#home-practicealerts`,
`homeLoadPracticeAlerts`) while start ≤ today ≤ end, no acknowledgment; groups = clin / sup /
nonclin / admin via `hbmGroupsOf`; also lists open individual staffAlerts via `alertStore.all`),
**News & announcements** (kv `app_news` {items:[{id,title,body,link,linkLabel,date,until,ticker,pinned,by}]}
— newest 4 in Latest Practice News (`#home-news`, `homeLoadNews`), all on the Announcements page
(`renderAnnouncements`), ticker:true items scroll in the top ticker; falls back to CONFIG.announcements /
tickerItems until the first post), **Events calendar** (same kv `app_events` as the homepage calendar),
**Roles & permissions** (the old page, `renderAdminRoles`; Super Admins or manage-permissions). Access:
capability `manage-homebase` (Admins + Super Admins by default, grantable to custom roles). kv default
tier (all staff read, admins write) — no rules change.

**Paychex entry report** (Payroll Processing → "📄 Paychex entry report", open or closed period; `ppuPaychexReport`,
`ppuPaychexRows`, CSV `ppuPaychexCsv`, print): one row per employee — FFS hours (sessions + paid no-shows +
meetings at FFS), Bonus $ (differential + over-threshold + CANS/additional + anniversary; hover for the
breakdown; anniversary-only rows for people not in the upload), Admin ($25/hr meeting hours and $), Paid
supervision hours; totals row. **Service code guide** on the Pay Period Snapshot ("📋 How each service
counts", `psGuideOpen`): plain table per Display Heading — capacity credit, % of FFS paid, extras — from
kv `app_code_guide` (no rates; published by `ppuPublishGuide` when Payroll Settings are saved or loaded with
a newer version).

**Manual group sessions** (Payroll Processing → "👪 Group sessions" tab; the three tabs Employees / Meeting &
Admin Time / Group sessions are now large highlighted buttons, `ppuTabsHtml`): group sessions aren't on the
Valant export, so payroll adds them per pay period — clinician, date (inside the period), start time, a
group service code from the workbook (G 90853 first), # clients, notes. Stored on the period doc as
`manualGroups` [{id,sid,date,start,code,clients,notes,by,at}] (audited); `ppuCompute(..., pp, groups)` scores
each like a Valant row (clinical credit, FFS %, differential timing) as a line with `manual:true` (counts as
signed for note stats). Entries can be added before the Valant upload; closed periods are read-only.

**Meeting & admin time — payroll entry + staff self-entry date gate:** `MTG_SELF_OPENS='2026-11-23'`
(`mtgSelfOpen()`, local midnight). Before then the staff Meeting and Admin Time page shows "Opens Monday,
November 23 — payroll is entering it for you" instead of the form (`mtgSubmit` is blocked too). Payroll
Processing → Meeting & Admin Time tab has an "Add meeting & admin time" form (`ppuMtgFormHtml`, `ppuMtgAdd`):
employee, type (CONFIG.meetingTypes → rate), date in the period, start/end, notes — saved to the same
`meetings` store with enteredBy:'payroll' (shown as "Payroll", removable); staff entries show as "Staff"
and prepopulate the tab from 11/23. Payroll Processing now computes the period whenever there's anything
for it (Valant rows, manual groups, or meeting time), so these tabs work before the Valant upload.

### Paychex columns, meeting categories, auto anniversary (Nov 2026)
- **Meeting & Admin Time types** (CONFIG_DEFAULTS.meetingTypes, set in code): `ffs-mtg` Meeting paid at FFS (approval: staff entries pending until payroll Approves; payroll entries auto-approved), `interim` Interim Supervision Hours provided (only for profile role *Interim Hourly Supervisor*; rate 'interim'), `consult` Consultation Group / Team Meetings ($25), `group-admin` Group Admin Time ($25, optional group name; no cap). Interim supervision is paid at 1.25× the person's FFS rate (hours only in Homebase).
- Each type has `aliases` so the old Google Form labels map on CSV import (`mtgTypeOf` falls back to alias match): Clinical Team Meetings / Program-Specific / Approved Admin Time for Special Project → consult; Group Preparation Time → group-admin; Administrative Meeting (FFS) → ffs-mtg; Temporary Supervision Provided → interim; "Other" → no category (warning until a rate is set). Import preview shows the mapping per label.
- **Paychex entry report** (`ppuPaychexRows`): FFS = session hours excluding group codes; Bonus $ = differentials + over-threshold + anniversary; Admin = $25/hr meeting hours + meetings at FFS (hours) + CANS/additional comp ($); group codes = `ppuIsGroupCode` (code starts "G "/"GV " or heading contains "group"), tracked as E.grpFfs; Groups = all group headings incl. manual groups; Paid No Shows; Paid supervision = SUP PAID + interim hours; Professional / Expense Reimbursement = placeholder columns (not tracked yet). CSV carries the breakdown columns.
- **Anniversary bonus**: `annivStart` setting (default 2027-01-01) — only pay periods starting on/after it pay automatically. On close, `ppuAnnivAlerts` writes a 🎉 staffAlert (kind 'anniv', ppId, level info) per person, deduped per pay period.
- Snapshot shows an "Interim Supervision Provided" tile when there are interim hours.
- CANS/additional comp is admin pay: snapshot shows it under Paid Time and Meetings and it is no longer in the bonus total.

### Meeting & Admin Time rebuild + HR page retired (Nov 2026)
- **Employee page** (`renderMeetings`, `.me-*` CSS in `mtgCss`): hero with this-period/YTD stats; 3-step form (type cards filtered by role with `desc` from meetingTypes → date + start/end or length chips → notes); "Submit & add another"; My time list for current/previous period with Edit (re-add then delete old — staff can't update per rules) and Delete for their own unpaid entries; earlier periods summary; Training reimbursement "coming soon" bookmark card. Open now — `MTG_SELF_OPENS` is empty (set a date to lock entry until then).
- **Meeting and Admin Time (HR) page retired**: nav hidden; `showPage('meetings-hr')` redirects to Payroll Processing → Meeting & Admin Time. Old functions left in place but unused.
- **Payroll Processing → Meeting & Admin Time**: CSV upload (`ppuMtgImport*`) like the Valant upload — only rows dated in the selected pay period import; others counted by period; duplicates (sid+date+start+type) skipped; names matched via `capImpMatch`; PAID rows get `paidPeriod`; per-label mapping preview. Payroll can Edit (`ppuMtgEdit`, mtgStore.update) or Remove any entry while the period is open.
- **Training Reimbursement tab** (`ppuReimbHtml/Add/Del`): period doc `.reimb=[{id,sid,date,desc,amountC,notes,by,at}]` → Paychex report "Professional Reimbursement" column (`ppuReimbBySid`).
- More aliases: 'ffs rate'/'at ffs' → ffs-mtg; 'admin rate' → consult.
- Entry form v2: step 1 is a one-column list using meetingTypes `short`/`icon`/`ex`/`order` (friendly names; the official `label` is what's saved); step 2 = Day (Today/Yesterday chips + date), Started (15-min select 7 AM–9 PM), How long (15m–3h chips + Other… up to 8h). End time is computed (`mtgDurPreview` → hidden #mtg-end).

### Group sessions logged by clinicians + Payroll Settings moved (Nov 2026)
- New meeting type `group-session` (`isGroup`, label 'Group session (not in Valant)', approval). Staff form shows group name, service code (group codes from published `app_code_guide`, fallback list) and headcount. Record adds `code`, `headcount` (and omits payDate/payMethod to stay under the 20-field rules limit).
- `ppuCompute`: group records are pulled out of the meetings loop (`grpRecs`). Pending (approved===false) → warning only. Codes in Payroll Settings `groupHeadCodes` (default G 90853, GV 90853, G PP 60, GV PP 60) pay `headcount × groupRate` ($17) → `E.grpHeadC/grpHeadN`, capacity credit from the workbook, no FFS hours. Other group codes run through `addRule` (workbook FFS + capacity). No differential on logged groups. Close marks `E.grpItems` PAID.
- Payroll Processing → Group sessions tab now lists these records (Approve / Edit / Remove, payroll can add). Old period-doc `manualGroups` still count and show as "older entry".
- Paychex Groups column = FFS group hours · per-participant $. Snapshot shows Group Sessions + Group Pay tiles.
- **Payroll Settings** is now a section of Homebase Settings (super admins): `hbmSections` 'payset' renders `renderCodeRules` into `#coderules-body` inside the section. The nav item is hidden and `showPage('coderules')` redirects there. New "Group Sessions" card (groupRate, groupHeadCodes).

### Nav + My Homebase widget (Nov 2026)
- Clinical Profile for Intake moved from Clinical Corner to the My Homebase nav section (same page id `intake-profile`).
- My Homebase widget `homeIpWidgetHtml` / `homeLoadIpWidget` (clinicians only, sits in `.hm-pair` with capacity + meetings): intake status pill, freshness vs IP_STALE_DAYS, open hours (virtual/in person), ages · modalities count, high-experience specialties, Update request / ✓ Still accurate buttons.
- Group entry rules: headcount = clients **marked as attending** (no no-shows / absent members); groups are always **1 hour** (staff form fixes length at 60 min; payroll form has no end time). Step 3 for groups asks "Anything payroll should know about this group?"; notes show on the payroll Group sessions list.
- Payroll Processing → Group sessions: logged entries listed first with "✓ Approve all"; hand entry is behind "+ Add a group by hand"; a hint links to later pay periods that also have logged groups. Pending groups produce one combined "For review" line.

### Tabs — one style site-wide (Nov 2026, option D)
- Global CSS block at the end of the main `<style>`: **level 1** `.hb-tabs > .hb-tab(.on)` (light navy strip, bold 14.5px labels, 4px orange bar under active) and **level 2** `.hb-subtabs > .hb-subtab(.on)` (plain row, teal underline). Counts use `.hb-n`.
- Older classes are mapped onto these with `!important` (pages inject their own CSS at render): L1 = .hbm-tabs/.hbm-tab, .tab-bar/.tab-btn(-active) (Employee File, roster popup, Candidate Management), .ppu-bigtabs/.ppu-bigtab (Payroll Processing views — subtitle hidden), .ip-tabs, .pr-tabs; L2 = .ppu-tabs/.ppu-tab (Payroll Settings, drill-down), .me-tabs, .offer-tabs/.offer-tab.active.
- Converted inline tab sets: Roles & permissions sub-tabs (`adminTabsHtml`), Treatment Profile tabs (`mkTab`), library category tabs (Clinical Policies / How-To, books). New tab sets should use `.hb-tabs`/`.hb-subtabs` directly.

### Payroll Processing layout (Nov 2026)
- Top bar (`.ppu-bar`): pay period select + status chip, Paychex entry report / Download CSV, Payroll Settings link.
- Open periods show a numbered checklist (`ppuStepsHtml`): ① Upload Valant export ② Link providers (unmatched listed inline; View all) ③ Review & approve (group sessions / FFS meetings awaiting approval with jump buttons, blocking problems and notes collapsible) ④ Close & save (enabled when ready). The old upload card, exception cards, provider-links card and bottom close button are gone.
- Group sessions tab: payroll hand entry removed (approve/remove only); compact table — action first, clinician + group + notes in one column, "When" = date · time, cap credit under the code, no horizontal scroll at laptop width.
- Steps v2 (`ppuStepsHtml(R,p,pp,closed)`, shown for open AND closed periods): ① Upload Valant Appointment Documentation CSV ② Verify or correct staff links ③ Review and approve meetings, groups and reimbursements ④ Close the pay period ⑤ Paychex CSV (Download + View report, disabled until closed; `ppuPaychexReport/Csv` refuse while open). Top bar keeps only a "Working preview (CSV)" while open.
- Approval gates closing: every staff-logged meeting & admin entry now saves `approved:false` (payroll-entered and imported rows are approved); pending meetings and pending groups are **blocking** exceptions; training reimbursements are added `approved:false` and need ✓ Approve (`ppuReimbApprove`, `ppuReimbPending`), checked in `ppuClose`. Only approved reimbursements reach Paychex. Meeting tab has "✓ Approve all" (`ppuMtgApproveAll`).

### Office Bookings (My Homebase, Nov 2026)
- Page `offices` (nav under My Homebase, `renderOffices`). Sites/office counts in `OFFICE_SITES` (AMH 9, HAD 11, SOWK/Longmeadow 10, NOHO 4); hours `OFFICE_OPEN`–`OFFICE_CLOSE` (7–20), whole-hour blocks. Office names/notes per site in kv `app_office_rooms` (Admins edit via “⚙ Office names”; default “Office 1..N”).
- Firestore `officeBookings` (`window.officeStore`): {site,room,sid,name,kind:'weekly'|'date',dow,date,until,start,end,status:'pending'|'approved'|'declined',note,skip[],requestedBy/At,decidedBy/At}. Weekly + one-off; `obOn` decides if a booking covers a date; `obConflicts` blocks overlaps with approved bookings (CTM can “Free up this day only” on a weekly booking).
- Therapists: view any site (site tabs → week → day grid of hours × offices), click an open slot or “Request an office” → pending. CTM/CPM of that site (`obCanManage`: Team match + title CTM/CPM) and Admins: “Requests waiting for you”, approve/decline, assign anyone directly (approved), free up a day, remove. Pending requests also appear in My Homebase → Needs your attention for approvers (`homeLoadOfficeReq`).
- My Homebase widget “My office” (`homeOfficeWidgetHtml/homeLoadOfficeWidget`): this week’s approved bookings + pending count.
- Virtual-only staff (profile Format = “Virtual Only”) don’t see the nav item, page or widget (`obShowFor`), unless they manage a site.
- firestore.rules: new `officeBookings` block (read: domain; create: own pending request, or Supervisor+/Admin; update: Supervisor+/Admin; delete: Supervisor+/Admin or own pending). Existing bookings are entered by CTMs by hand (no import).
- Site visibility: `obSitesVisible()` — Admins/Super Admins see every site; therapists, CTMs and CPMs see **only their own Team’s site** (single “🏢 Site offices” header, no site tabs). Staff with no office Team get a message.
- CTM alert: each request shows in the CTM’s My Homebase → Needs your attention (“N office requests to review” with who/when) and a red count badge on the Office Bookings nav item (`obPendingForMe`, `obBadge`). CTMs can also “+ Assign an office” to add anyone to their site’s calendar.
- **Office settings** (Homebase Settings → 🚪 Office settings, `hbmRenderOffices`; Admins / manage-homebase): per site — opening/closing hour, open days, “bookings open at this site” switch (kv `app_office_cfg` {SITE:{open,close,days,on}} via `obCfg`), and the office list (rename, note, reorder, add, remove with upcoming-booking warning; kv `app_office_rooms`). Office Bookings has a “⚙ Office settings” button that links there. Calendar grid, request form and save validation use the site’s hours/days; closed days show “closed”.

### Last wave (Nov 2026)
- **Clinical Profile for Intake** now uses option D tabs: header card (avatar, name, status pill, clinician picker, Save) + `.hb-tabs` (New Client Request · Ages & Modalities · Diagnostic Realms & Exclusions · Identities (optional)); the left rail is gone (the Dx summary sits beside the realms on that tab). New optional **Identities** tab: `IP_DOC.ident={list:[],other:''}` chips from `IP_IDENTS` (LGBTQIA+, race/ethnicity/culture, lived experience, faith & language) + free text; never required; shown as 🌈 chips on Intake Finder cards.
- **Staff alerts have a realm** (`SA_REALMS`: Clinical, Documentation, Billing, Credentialing & licensing, HR, Compliance, Scheduling & office, IT, Other — required). Billing alerts can carry a **Valant client code only** (validated: no spaces, must include a digit), a reason (`SA_BILL_REASONS`) and **⛔ Hard stop** (forces level Critical). Realm tag + client line show on My Homebase, the Employee File flags, the alert modal and Homebase Settings.
- **Bulk Record Upload** (was CEU Uploads; page id still `ceu-upload`, nav moved to Admin Logistics): many files → employee (filename match) + destination (`DOC_SECTIONS`: hiring, license, ceus, review, personnel, comp, other; guessed from filename; “set every unassigned file to…”) + name/date (CEU: title/date/hours). CEU → `_ceus` + staffFiles doc as before; others → `_files` with `section`, `label`. Employee File: Non-Private Docs grouped by section (comp excluded), Credentialing tab lists `license` docs, Comp & Pay tab lists `comp` docs; single upload has a “file into” picker (`docsListHtml`).
- My Homebase news ticker line removed (and the Ticker option on news posts).
- Nov 2026: **Homebase Management renamed Homebase Settings** and moved to the top of Admin Logistics. **Bulk record upload** is now a Homebase Settings section (`HBM.sec='bulk'`, admins; renders `renderCeuUpload` into `#ceu-upload-body` inside the section); the old nav item is hidden and `showPage('ceu-upload')` redirects there.
- **Therapy Thrive** (Clinical Corner, page `therapy-thrive`): coming-soon placeholder via `PLACEHOLDERS`.

### Cleanup Batch 1 (Nov 2026) — see Claude outputs/cleanup/
- Removed ~97 unused functions and 18 hidden pages (old Meeting & Admin Time (HR) page code, old "Payroll Processing (retired)" hand entry, My Therapist Profile, old Employee Profile page, old Alerts / Capacity Data / Suggestion Box pages, Intake Traffic Control and 10 empty stubs). Redirects for old links kept (#meetings-hr, #coderules, #ceu-upload, #clin-howtos).
- Kept on purpose: the Payroll Review *code* (prOpenSheetForPP — the Capacity Dashboard pay-sheet fallback for non-Payroll-Processing periods still uses it; only its page was removed) and the self-running startup helpers `seedSuperAdmins` / `promoteOnboardingToActive` (they run on every load).
- Supply Ordering added to Admin Logistics (admins only); eCANS added to Clinical Corner as coming soon. Employee File (roster view) Credentialing tab now lists credentialing documents and Comp & Benes lists comp documents.
- Verified with Claude outputs/cleanup/sweep.js + flows.js: all 34 remaining pages identical to baseline for 5 role views, 0 JS errors, 13/13 flows pass.
- **Cleanup Batch 2:** removed 217 unused style rules (old capacity cards, old Clinical Profile rail/cards, treatment-profile, old onboarding workflow buttons, old chat widget, etc.; 8 selector lists trimmed) and the unreachable Therapist Profile / Intake Coordinator code block (TP_* constants, renderIntakeCoord). Verified: 68 page screenshots (Super Admin + Therapist) pixel-identical before/after, all 34 pages match Batch 1 for 5 role views, 13/13 flows pass. index.html now ≈1.37 MB (from 1.54 MB before cleanup).
- **Cleanup Batch 3:** removed 131 style declarations that were always overridden (the same selector set the same property again later, or an `!important` rule for that exact selector already set it) and 17 rules left empty by that; static CSS 65 KB → 62 KB, duplicate selector definitions 56 → 38 (the rest set different properties, so they stay as is). Only the main static `<style>` block was touched; CSS injected by page modules (ppuCss, ipCss, …) wasn't. Verified: 68 screenshots identical except emoji anti-aliasing on the Log out button; 34 pages match Batch 2 for 5 role views; 13/13 flows pass.

### Phase 4 wrap-up (Nov 10, 2026)
- firestore.rules: staff can no longer write `kv/tp_*` (retired therapist-profile drafts). Deploy together with the `officeBookings` rules from Office Bookings.
- Added the "Current state" section at the top of this file.

### Suggestion box saves (Nov 10, 2026) — ⚠ rules
- `submitSuggestion` writes to Firestore `suggestions` via `window.suggestStore`. Anonymous (default) saves no name or staff id; otherwise the signed-in person's name (the old pick-any-name list is gone). Super Admins: Homebase Settings → 📬 Suggestions (filter Open/New/Done/All, mark read/done, private note) + “N new suggestions” in Needs your attention (`homeLoadSuggAlert`). New rules block `match /suggestions/{id}` — deploy with the rest.

### Payroll Processing CSV name matching (Nov 2026)
- Meeting & Admin Time upload and the new Training Reimbursement upload match names like Valant provider links: saved link → `ppuMatchStaff` → pick from "Possible matches"/Everyone. Shared helpers `ppuImpNameLookup`, `ppuImpNamesPanel`, `ppuMtgNameLink(key,sid,'m'|'r')`, `ppuImpSaveAuto`.
- Links saved in payrollConfig doc `ppuMtgNames` {map:{normalised name: staff id}}. Unmatched rows don't import until picked.
- Reimbursement upload (`ppuReimbImport*`, `PPU_RIMP`): all rows go into the selected period as unapproved; duplicates and PAID rows start unticked.

### Pay privacy for leaders/non-clinical + Reimbursements tab (Nov 2026)
- `payHideMoney(s)` = non-clinical OR not diff/bonus eligible (`payEligible`, so the Employee File override applies). Those people see hours/headcounts only, no $ except the anniversary bonus: Pay Period Snapshot (`paySnapNoMoney` → `ppuStatementHtml(opt.noMoney)`, `prMtgTable(...,'none')`), Meeting & Admin Time page (`mtgNoMoney`), My Homebase meeting widget. Super Admins viewing someone else's snapshot still see $.
- Their snapshot also: no FFS Hours Paid, no service-type bars, no FFS/differential columns; no-shows read "No Show - Client Charged" / "No Shows - No Charge" (`psNoMoneyHead`); bonus band titled "Bonus" (anniversary only); no Paid Time, Supervision and Meetings band; no unpaid-meetings card.
- Payroll Processing "Training Reimbursement" tab is now **Reimbursements** with categories `REIMB_CATS` (training, license → Paychex Professional Reimbursement; others → Expense Reimbursement; `vendor:true` rows never paid via payroll). `reimbGuessCat` maps the Check Request form's category/type.
- CSV upload reads the Check Request sheet (never reads client name/address columns; "Refund Check to Client" rows skipped). Paid rows → `payrollConfig/reimbHistory` {rows}; unpaid → current period unapproved. Name match also by APP email. History card on the tab merges imported history + closed periods' reimbursements, filter by category/year/person, recategorize/remove imported rows.

### Fix: pay period wouldn't close ("Could not save the snapshot") (Nov 2026)
- Cause: `payrollSnapshots` is create-only. A big period's main snapshot doc (employees + their meeting items) could exceed Firestore's 1 MB limit, and the failed attempt left ledger-part docs behind, so every retry hit "update denied".
- `payStore.createSnapshot` now writes each attempt under its own token (`linePrefix`/`empPrefix`), stores employees+exceptions as JSON text parts, uses `<id>_r<token>` if the main doc already exists, returns the id used, and keeps the reason in `payStore.lastError` (shown in the toast). `getSnapshot` reassembles; the period's `snapshots[].id` is used to load it. Old snapshots still load.

### Capacity Dashboard: hours before hire date warning (Nov 2026)
- `capHoursBeforeHire(s)` = hours credited in pay periods that ended before Date of Hire. When present, the attainment callout is replaced: admins (and anyone viewing someone else) get "Hours credited before hire date — check the Date of Hire or provider link"; the person themself gets a neutral "being double-checked" note instead of the congratulations.

### Capacity changes vs the new-hire ramp (Nov 2026)
- `capRampCheck(s,fromISO,hireRaw)`: a Weekly Capacity change can't start inside the ramp (day after hire → hire+44; full pace from hire+45 = `capRampEnd`). A change dated on/before the hire date = starting capacity (`capSetStartingCapacity`), ramp still applies. Enforced in Capacity adjustments (`capAdjAddChange`) and the Employee File edit (`capEfCollect`).
- Employee File: Date of Hire must parse (saved as MM/DD/YYYY); changing it is blocked if an existing capacity change would land inside the new ramp. `capAdjustNotes` flags any existing change inside the ramp.

### Employee File Weekly Capacity = same timeline as Capacity adjustments (Nov 2026)
- Changing Weekly Capacity on the Employee File now requires choosing when it starts (`ef-capwhen`): hire date (= starting capacity via `capSetStartingCapacity`, ramp applies), this pay period, or a date (ramp guard applies). Live effect line (`capEfEffect`: goal to date and year goal before → after). Biweekly is read-only (2 × weekly). `capEfHistHtml` lists recorded changes + ramp window. Saving clears the goal cache and re-renders the Capacity Dashboard if open.
- Previously the date box silently defaulted to the current pay period, so the YTD goal barely moved — that's why edits "didn't impact the dashboard".

### Rules: effective dates, bulk re-close, workbook UI; one capacity editor (Nov 2026)
- **Effective-dated rule changes:** `rules.changes=[{id,k,old,v,from,at,by,ver}]`; `ppuRulesAt(rules,dateISO)` / `ppuRulesForPP(ppId)` give the rules in effect on a pay period's start (used by compute, groups tab, codes tab and the snapshot). Saving asks "Effective from" (pay period, or "All pay periods" = drops that field's dated history). Version history tab lists dated changes with "Apply to all pay periods" (`crDatedAll`).
- **Bulk re-close** (`PBR`, `ppuBulkOpen/ppuBulkHtml/ppuBulkRun`): Payroll Settings → ↻ Re-close pay periods (also offered after a save, and "Re-close several…" on a closed period). Reopens + recomputes + `ppuClose({silent:true})`; periods with issues/pending/unlinked are left open and reported. Reason required.
- Workbook: Category is a dropdown (+ "New category…") and a category filter; #/Category/Service ID columns and the header are frozen (`.cr-scroll`).
- **Capacity:** Weekly Capacity is changed ONLY in the capacity dialog (`capDlgOpen`) — Employee File Admin actions → Change capacity…, the "📈 Change capacity" link on the profile, the "Change…" button on the (now read-only) edit-form field, and Capacity adjustments. Dated (hire date = starting capacity/ramp, this pay period, or a date after the ramp), live goal effect, recorded changes with Remove; `capRefreshViews` re-renders.

### Group capacity credit = attendees × .33 (Nov 2026)
- Every logged group session with a headcount (any group code): clinical-hours credit = headcount × `settings.groupClinPer` (default 0.33, editable in Payroll Settings → Differentials & Bonuses, dated like other settings). Pay is unchanged (headcount × groupRate). Other group codes still use their workbook row.

### Group share on capacity dashboards (Nov 2026)
- The "Group Clinical Hours" widgets read `GROUP_CREDIT_DATA` (kv/app_group_credit, per year) = each person's group-session credit per pay period, written by `ppuWriteCapacity` from `E.grpClin` (logged groups: attendees × .33; Valant rows with a group-session code: any 90853 or per-participant code — `ppuIsGroupSession`). It's already inside CLINICAL_HOURS_DATA, so `capRealHours` moves it from individual to group (total unchanged). Legacy GROUP_HOURS_DATA (raw × 0.333) still adds. Populated when a period closes → re-close earlier periods to fill history.

### Staff roles & titles editor; missing-info detail (Nov 12 2026)
- Homebase Settings → Roles & permissions → **Staff roles & titles** (`rtHtml`, ADMIN_TAB 'rt'): add / rename / delete roles (CONFIG.roleOpts) and job titles (CONFIG.jobTitleOpts). Rename/merge or delete migrates every staff record (`rtMigrate`); delete asks where to move people. Locked roles used by code: `RT_LOCKED`. Saved to kv/app_config with `removedRoleOpts` / `removedJobTitleOpts` so deleted built-ins aren't re-added by `cfgApply`.
- Deleting a custom access role (`permDel`) now asks where to move its people (another custom role or built-in access).
- Employee profile "Alerts & flags": the missing chip lists the fields ("❗ Missing: Email, Phone, … +N more") and opens the fill-in list (`showMissPopover`).

### Payroll Processing fixes (Nov 12 2026)
- Step 3 lists every blocking problem with direct buttons (`ppuProblemsHtml`): Open it → (`ppuGoLine` jumps to and highlights the appointment row `#ppu-L-<key>`), Change code…, Not a duplicate, Exclude…, Fix in Payroll Settings → (`ppuGoRule` opens the workbook searched to that code), or the Groups/Meetings tab / step-2 links.
- Meeting & Admin Time entries are only PAID when their period closes. `ppuMtgInPP(m,pp)` decides membership (unpaid & unclaimed or claimed by this period; PAID only in its period). Opening an open/reopened period runs `ppuMtgUnpayOpen` (PAID→UNPAID for entries tied to it) so they stay editable; the CSV import no longer marks PAID (keeps `csvStatus`/`csvPayDate`) and ties rows to the period via `paidPeriod`. `ppuMtgEdit` blocks only entries paid in another period.
- Closing shows a full-screen spinner with step text (`ppuBusy`).
- 'Screening' added to `PPU_HEADS` (its own column) — it used to raise a "No display column" note (e.g. Judge, Anjali).

### Report Center (Nov 12 2026)
- `renderReportCenter` (RC state). Super Admin: per pay period, reads the Valant rows (`payStore.rows`) and re-runs `ppuCompute` with `ppuRulesForPP`, the period's corrections, current links and logged groups → cached counted lines {sid, date, st, en, tx, cat, head, del, fac, clin} (`rcLoadPP`). Admins: hours from CLINICAL_HOURS_DATA (no code filters, no Office Utilization).
- Dates: presets `RC_PRESETS` (this/last pay period, MTD, last month, QTD, last quarter, YTD, last 30/90 days, custom) via `rcDates()`; `rcRange()` = pay periods overlapping; lines filtered by date; goals by exact dates (`rcGoalBetween`); chart buckets by pay period / month / week (`rcBuckets`).
- **Clinical Hours Analysis:** filters (dates, site/Team, role, format, title, staff status, category, code, delivery); KPIs; hours vs goal per pay period (SVG bars + dashed goal); hours vs goal by site; breakdown by site / license level / format / title / tier / clinician (CSV); hours by code / category / heading. Goal = `capGoalBetween` per person per period.
- **Office Utilization:** approved bookings (`obOn`) vs in-person sessions by the booked clinician at that site overlapping the booked hours; KPIs, by site, weekday×hour heatmap, by office, by clinician; in-person sessions with no booking; virtual hours inside booked slots. Valant FacilityID → site map guessed (`rcFacSite`) and editable, saved in kv/app_rc_facmap.

### Report Center additions; Homebase logo; welcome + tour (Nov 12 2026)
- Report Center → **Sessions & Peak Times** (`rcSessionsHtml`): all counted appointments (in person + virtual) by home site + entire practice (CSV), stacked in-person/virtual bars, where in-person sessions happened (by facility), peak start-hour line chart (`rcLineHours`), sessions by weekday.
- Office Utilization → **Office grid** (`rcRoomGrid`): one row per office, one column per hour, cell = used/booked hours, weekday filter (`RC.ou.dow`).
- Brand: public/homebase-logo.png (wordmark cropped from the brand kit, used as is), favicon.png (180, house mark), favicon-32.png, favicon.ico. `LOGO_SRC`/`HB_LOGO_SRC` = /homebase-logo.png. Sidebar shows the logo on a white tile; sign-in card shows it. Title "Homebase — Let's Work Together".
- **Welcome** after sign-in (`hbWelcomeMaybe` from the auth module, once per browser session; "Don't show this" = localStorage hb_welcome_off): logo + tagline, "Take the tour" / "Continue to site".
- **Tour** (`hbTourStart`, `HB_TOUR_STEPS`): spotlights the sidebar items the person can see, Next/Back/Skip, arrows/Esc; positions divide by the body zoom (1.35). "🧭 Take the tour" under the logo.
- **Clinician walkthrough** (`HB_TT_STEPS`, `hbTTStart/hbTTShow/hbTTDraw`): for therapists/supervisors (and clinicians in other views except admin roles) "Take the tour" runs a chaptered, page-by-page walkthrough — Welcome → start page widgets → Meeting & Admin Time form → Capacity Dashboard → Office Bookings → Clinical Profile for Intake → Pay Period Snapshot → Employee File / policies → done. It navigates pages, waits for each target, spotlights it, glows the menu item (`.nav-item.hbt-on`), shows chapter progress; missing targets are skipped; ends back on My Homebase. Admin roles get the menu tour (`hbTourStart('menu')` forces it).

### Team (site) history (Nov 15 2026)
- `staff._teamHist=[{from:'YYYY-MM-DD'|'',team}]`; `staffTeamHist`, `staffTeamAt(s,iso)`, `staffTeamSegments(s,a,z)`, `staffTeamRecordMove`. Changing Team on the Employee File edit form requires "Date they moved to the new team" (`ef-teamfrom`, blocked if a later move exists). Profile shows the history + "🗓 Team history" dialog (`teamHistOpen`, also in Admin actions) to add / change / remove moves.
- Report Center uses the team on each date: site filter, hours & goal by site (goal split across team segments), breakdown by site, Sessions & Peak Times by site. Capacity Dashboard / other pages still group by current Team.

### Office Utilization overhaul — live + retained history (Nov 15 2026)
- `rcOfficeHtml` rewritten. **Live** card (`rcOfficeLive`): per site, offices in use right now, today's booked vs available hours, today's office×hour grid with names.
- **History** (`OFH`, `ofhBackfill`): every past day is frozen into kv `app_office_hist_YYYY_MM` {days:{iso:{at,sites:{SITE:{open,close,openDay,rooms,occ:[{id,room,sid,name,start,end,kind}]}}}}} on an Admin's visit to Report Center or Office Bookings (backfills all missing days from the first approved booking to yesterday; kv write = admins). Reports read saved days, live for today/unsaved.
- Measures: occupancy = booked ÷ available office-hours (offices × open hours on open days); weekly occupancy lines per site (`rcOccLines`); by site; office×hour occupancy grid (`rcRoomGrid`, weekday filter); weekday×hour occupancy heat (`rcHeat`); by office; by clinician; CSV of the full booking record. Super Admin adds Valant "used" hours, virtual-in-slot, in-person with no booking.
- Bookings keep history: `obRemove` ENDS a started weekly booking (until = yesterday, endedBy/endedAt) instead of deleting; past one-offs can't be removed; only not-yet-started bookings are deleted.

## Events: picture, RSVP and RSVP reminders (Nov 15 2026)
- Event modal (`hcalEdit`) has `hcalEditExtrasHtml`: picture/flyer upload (PNG/JPG/GIF/WebP ≤5 MB → Storage
  `refLibrary/{eventId}/{file}`, saved on the event as `img:{path,url,name}`; no storage rule change) and
  "Ask people to RSVP" → `rsvp:{on,by,maybe,guests,alert,alertFrom}`.
- Answers: Firestore `eventRsvps/{eid}__{sid}` via `window.rsvpStore` (mine/forEvent/set/remove). Each person writes
  only their own; Admins read all. **Needs a firestore.rules deploy.**
- `hcalRsvpHtml` (buttons on the calendar card), `homeLoadRsvpAlerts` (💌 reminder in Needs your attention for invited,
  unanswered people from alertFrom to the RSVP-by date), `hcalRsvpAdminLine` / `hcalRsvpList` / `hcalRsvpCsv` (admin counts,
  names by answer + no reply, CSV). Invited = active staff, practice-wide or the event's team.
- Capacity chart: month labels (`monthAxis`) under the plot; chart height 366, padB 84.

## Report Center chart labels (Nov 15 2026)
- `rcBarsTime` shows a second label line (`p.sub`): pay-period dates (1/5–1/18) and week dates; weeks are labelled
  "Wk of M/D"; months show the year on the first bar and January. Hours value above each bar when there's room.

## Legal name / preferred name / pronouns (Nov 15 2026)
- Roster fields 'Legal Name', 'Preferred Name', 'Pronouns' (editor: ef-legal / ef-pref / ef-pron, replacing ef-name).
- 'Clinician' stays the DISPLAY name used by every screen, report, dashboard and document: `staffApplyNames(p)` sets it to
  Preferred Name, else Legal Name, on save, and carries a rename into other people's 'Supervisor' / 'Reports To' (stored as names).
- Name matching (capImpMatch, findSimilarStaff, ppu Valant provider match, prSuggestSid, super-admin seed, add-employee dupe check)
  checks both names via `staffNameKeys(s)`. Legal name shows only on the profile (admins) and in roster search.
- Pronouns: `staffPronounTag(s)` beside the name on the profile header and roster; "Pronouns" row on the profile.
- Existing records: Legal Name is blank until someone saves the profile (the editor pre-fills it from the current name).

## My Homebase layout + Locations (Nov 15 2026)
- Home: Row 1 = site & emergency | Needs your attention + Latest Practice News (news moved up). Row 2 = `homeCapRowHtml()`:
  wide capacity card (`hs-capwide`, extra detail from `homeCapMoreHtml`: year to date vs expected, ahead/behind, weekly goal,
  group credit, catch-up pace, the four benchmarks) beside Clinical Profile for Intake + My office. Row 3 calendar, Row 4 suggestion box.
  Meeting & admin time widget removed from the homepage (and from the therapist tour); the Meetings page is unchanged.
- Homebase Settings → 📍 Locations (`hbmRenderLocations`, `locEdit`, `locSave`, `locClose`/`locCloseCommit`, `locReopen`).
  Data = CONFIG.siteDirectory[code] {l, addr, phone, police, fire, offices, closed, closedNote} + teamLabels/siteMeta/siteOrder/teamOpts,
  saved to kv/app_config by `locSaveConfig`. Code is fixed (it's the staff Team code and the booking site code).
- `OFFICE_SITES` is now a getter: open locations with offices (room count from kv/app_office_rooms, else `offices`, else defaults).
  `officeSitesAll()` includes closed ones — Report Center uses it so history stays. New location with N offices creates rooms
  "Office 1..N". Closing (from a date) ends weekly bookings the day before, declines later one-time ones, hides it from pickers
  (`locOpenCodes`, `siteIsOpen`). Team pill colours for new codes come from `locApplyCss()`. Weather only for built-in sites (SITE_NWS).

## Intake profile realms, Back button, Roles & permissions retool (Nov 15 2026)
- Diagnostic Realms & Exclusions: rows are `.ip-lvrow` with one segmented control `.ip-lv` (Low / Moderate / High / Prefer not;
  brand colours). Identity items simply have no "Prefer not" (blank slot keeps columns aligned) — no "can't be declined" label.
  "Your selections" (High / Low / Prefer not) is a strip of chips above the list instead of a third column.
- Topbar Back button `#hb-back` ("← <previous page>"): `HB_BACK` stack, `hbBackTrack` (called in showPage), `hbGoBack`, `hbBackPaint`.
- Roles & permissions (Homebase Settings → Roles & permissions, first sub-tab): one list of built-in levels + custom roles
  (`renderPermBuilder`, `permEditorHtml`). Super Admins can rename built-in levels and change their description/colour
  (PERM.names in kv/app_perm_roles, applied to ROLES by `permApplyNames`; originals in ROLES_ORIG), edit pages/abilities
  (not Super Admin, which sees everything), and add people to a level (`permSaveLevel` sets ROLE_MAP + persistRoles).
  "Reset" restores name + page access. Sub-tabs: Roles & permissions · Who has which level · Staff roles & titles.
- Capacity ring (Nov 15): 112px, thin 5.5 stroke, navy % + 'of goal'; a faint inner arc shows how far over 100%.
- Homebase Settings (Nov 15): sections are a grouped side nav (`hbmShell` → .hbm-layout/.hbm-nav/.hbm-nl, `hbmGoSec`) instead of top tabs. Container class is .hbm-content (.hbm-main is the row text class).
- Office Utilization simplified (Nov 15): `rcOfficeHtml` = toggle chips (Dates presets + from/to, Site, Days, Show Booked/Used [SA]) → 4 KPI tiles → ONE office×hour grid (all sites grouped, row + site totals) + CSV + collapsed Valant location mapping (SA). Weekday chip now filters everything. Old live/weekly/heat/tables helpers (rcOfficeLive, rcOccLines, rcRoomGrid, rcHeat) are unused but kept.
- Office grid header (Nov 15): big site name + tags for date preset/range, day filter and Booked/Used (.ou-big/.ou-tags).
- Office grid booked + used together (Nov 15): each cell (roomHeat {a open days, b booked, k booked on days with Valant data,
  u used}) is filled green (used) / red (booked, no in-person session) / teal (booked, no Valant data yet) in proportion,
  stronger colour = booked more often; number = % of open days booked. Used % = used ÷ booked on data days (T.bkd).
- Recommendations (`rcOfficeRecs`): weekly bookings to Free up (<25%) / Review (<50%) from past occurrences with Valant data
  (≥4; last 4 weeks count double; used = booked person had an overlapping in-person session at that site), ranked by empty
  hrs/week, with "End booking…" (`rcRecEnd`, sets until=yesterday). Plus offices booked <15% of open hours (≥4 weeks), grouped by site.

## Recruitment overhaul — step 1: new application form (Nov 15 2026) ⚠ rules + functions
- `public/apply.html` rebuilt from scratch: 7-step form (Before you start [client gate, staff connection] → About you →
  Position & licensure [Psychotherapist I/II cards, `POSITIONS`; license auto-suggests position; pre-licensed asks expected
  licensure + supervision] → Schedule & location → Clinical focus → In your words → Resume & submit [required resume,
  optional cover letter, summary, consent]). Brand colours, mobile-friendly, honeypot + 8-second guard.
- Writes one flat, readable doc to `applications` ('_v':2, '_token', '_resume'/'_cover' {path,name,size,type}); ≤51 keys
  (rule limit 60). Files → Storage `applications/{36-hex token}/(resume|cover)_<name>` (PDF/Word, 10 MB, public create,
  Admin read/delete). **storage.rules + firestore.rules changed → deploy storage and firestore:rules.**
- Recruitment inbox shows Position + "📄 resume" and Open resume / Open cover letter buttons (`appsOpenFile`); `_` keys hidden.
- Admins see "N new applications to review" in Needs your attention (`homeLoadAppsAlert`, `#home-appsalert`).
- Confirmation email: Cloud Function `applicationReceived` (functions/index.js) adds a `mail` doc for the Firebase
  **Trigger Email** extension (must be installed with SMTP for hr@). `firebase-admin` added to functions/package.json →
  `cd functions && npm install`, then `firebase deploy --only functions`. Clients can't touch `mail` (no rule).

## Report Center loading speed (Nov 15 2026)
- `rcLoadPP` saves each pay period's counted lines as one summary doc `payrollConfig/rcLines_<pp>` {sig,at,n,data (packed JSON, `RC_PACK`)}
  and reuses it while the fingerprint `rcSig` matches (upload id/chunks, status, snapshot count, closedAt, corrections, manual groups,
  rules in effect `ppuRulesForPP`, provider links `RC._linkSig`, logged group meetings in the period). Anything changes → recomputed
  and re-saved. `rcEnsure` loads up to 6 periods in parallel. Super Admin only (payrollConfig rules) — no rules change. No client names.
- ⚠ storage.rules: `firestore.get()` doesn't work in this project's Storage rules, so `isAdmin()` there = only the hardcoded
  accounts in `isBootstrap()` (will@, michael@, comms@). Applicant resumes (applications/…) open only for those accounts until
  roles move to auth custom claims. (Nov 15: restored Will's Nov 12 storage.rules after it was overwritten by a stale copy.)

## Report Center: chip filters everywhere, chart headers, Workforce Analysis (Nov 15 2026)
- Shared filter UI (office-utilization style): `rcChipRow(label,key,opts,cur,fnName,allLabel,max)` (pill buttons, "+N more"),
  `rcDateRow()` (date presets + from/to), `rcFilterBar('hours'|'sessions')` (Dates, Site, Role, Format, Title, Staff,
  Category, Code, Delivery; `rcFSet`). Every chart card starts with `rcHead(eyebrow,title,tags,right)`; `rcTags()` lists the
  active filters. Breakdown / service "group by" and pay period / month / week switches are chips too.
- Clinical hours bar chart: axis titles ("Clinical hours", "→ Pay period (dates under each bar)" / week / month),
  value above each bar, dates under each label.
- New tab **👥 Workforce Analysis** (`rcWorkforceHtml`, Admins; no pay data). State `WF` (own dates `wfDates`: This year,
  Last 12 months, Last year, This quarter, Last 90 days, All time, custom). Filters: team (team on the date of each event via
  Team history), clinical/non-clinical, title, role, format, employment type (Capacity Tier), license. Headcount on a date =
  hired on/before and Term Date not passed (former staff without a Term Date are excluded + noted). KPIs: headcount (clinical/
  non), net change, hires, separations (≤90-day early leavers), turnover = seps ÷ avg(start,end) (+ annualized pace), retention,
  average tenure, on leave/onboarding/offboarding. Monthly trend SVG (`wfTrendSvg`), breakdown table by any dimension (CSV
  `wfCsv`), tenure bands, composition, new hires + separations lists, coming up in 60 days (anniversaries, last days, licenses).

## Clinical Policies → PDF sign-offs (Nov 15 2026) ⚠ rules + storage + bucket CORS
- Clinical Policies & How-To Manuals page tabs: **📜 Clinical Policies** (new, `LIB_CAT='pol'`, `polRender`) · Clinical How-To Manual ·
  (Super Admin only) "Clinical Policies Manual (old)" = the old book + sign-off rounds, kept read-only for history.
- Data: Firestore `policies/{pid}` {title, cat (POL_CATS), desc, aud (hbmAudMatches shape), status active|retired,
  versions:[{v,path,name,size,sha (SHA-256 of the PDF),at,by,notes,due}]} — all staff read, Super Admin write.
  `policySigs/{pid}_v{n}_{sid}` create-only {pid,v,sid,email (auth),name (typed),legal,statement,sha,title,file,openedAt,ua,at=server time}
  — only the signer can create (rules check id, sid, email, request.time); only signedPath/signedKind/signedAt can be added later; no delete.
  Storage: `policies/{pid}/v{n}/{file}` (immutable, Admin create, all staff read), `policySigned/{email}/{pid}_v{n}.pdf` (signer writes once).
- Signing (`polDocHtml`, `polSign`): PDF in an iframe; checkbox + typed name unlock 4 s after the PDF loads (or "Open in a new tab");
  mismatch with the legal name asks to confirm. Signed copy = original PDF + signature certificate page (`polMakeSignedPdf`, pdf-lib
  1.17.1 from cdnjs, loaded on demand); falls back to certificate-only if the PDF can't be fetched (bucket CORS — see storage-cors.json;
  `gsutil cors set storage-cors.json gs://advance-intranet.firebasestorage.app`). `polDownloadSigned` regenerates it if missing.
- Assignment: audience + version due date; people hired after a version was published are due hire + 14 days (`polDue`).
  New version (`polNewVersion`, "what changed" required) → everyone assigned signs again (status 'update'); old signatures kept.
- Alerts: pinned (data-crit=1) "Please sign / Overdue" items in Needs your attention (`homeLoadPolicyAlerts`, `#home-policyalerts`)
  + red count badge on the nav item (`polBadge`). Admin (`polAdminHtml`, `polAdminDetail`): % signed per policy, by-person table,
  per-policy status chips, signed copies, version history with fingerprints, audit CSV (`polCsv`), retire/restore.

## Insurance Catalogue + Projected Revenue (Nov 15 2026) — Super Admin only
- Homebase Settings → Billing & payroll → 🏥 **Insurance Catalogue** (in progress; `insRender`, `INS`): CPT code table (code, service,
  average reimbursement) seeded with APP's averages (`INS_SEED`: 90791 140.68, 90832 58.87, 90834 88.53, 90837 120.13, 90839 113.30,
  90840 55.78, 90846 82.43, 90847 86.08, 90882 71.80, 90887 59.40, 90853 32.14), plus payer columns with known rates and their average
  ("use as average"). Saved to `payrollConfig/insCatalog` (Super Admin rules; no change). This is practice revenue, not clinician pay.
- Report Center → 💲 **Projected Revenue** (`rcRevHtml`, tab only for Super Admins): counted Valant lines × catalogue average by CPT
  (`insCptOf` takes the 5-digit 9xxxx code; logged groups = attendees × 90853 rate). KPIs: estimated revenue, per week (weeks with data),
  per appointment, per clinical hour, projection (avg weekly revenue over the last 8 weeks with data × weeks to the horizon — year end /
  3 / 12 months; `RC.revH`), actual + projection, capacity-goal potential (goal hours × revenue per clinical hour). Monthly chart
  (`insRevSvg`), by CPT (CSV `insRevCsv`, unrated codes listed), by site, top clinicians. Uses the same chip filters as Clinical Hours.
- Report Center filter bar: the Role row was removed at Michael's request (Nov 15); Workforce Analysis keeps its own Role filter.
- Event attachments (Nov 15): `event.files=[{path,name,size,type}]` (≤10 per event, ≤20 MB each; PDF/Office/images/txt) in Storage refLibrary/{eventId}/att_<time>_<name>; modal section (`hcalAttPick/hcalAttRemove/hcalAttCommit`), chips on the calendar card and Settings → Events (`hcalAttLinks`, `hcalAttOpen`); deleted with the event. Upload needs a Storage-admin account (isBootstrap).

## Self-service demographics (Nov 15 2026)
- New ability `edit-own-profile` in PERM_CAPS (Roles & permissions → edit a level/role → "Edit their own profile (demographics only)";
  off by default). When on, the person's own Employee File shows "✏️ Update my information" (`selfEditAllowed`, `selfEditOpen`,
  `selfEditSave`) for SELF_FIELDS only: Legal Name, Preferred Name, Pronouns, DOB, Address, Personal Phone, Personal Email,
  Emergency Contact Name/Relationship/Phone. Display name ('Clinician') follows preferred/legal name; supervisors (named in others'
  Supervisor/Reports To) can't change their preferred name themselves. Admins keep the full editor (now also has the personal +
  emergency contact fields). New private fields are in PRIVATE_FIELDS → staffPrivate (self + admins).
- Server: staff/staffPrivate rules already let people write their own record, so this is a UI permission like the others.
- Employee File "Demographic & Employment" tab (Nov 16, Michael picked Option A "simple list"): `pfDemoHtml` — sections with a
  header bar (Contact · Personal · Emergency contact · Job · Capacity), label → value rows (`pfF`, `pfM` shows red "Missing" to
  admins), two columns of rows on wide screens (.pa-*). Contact = APP email ('Email Address'), APP Google Voice ('Google Number'),
  Alternate email, Alternate phone. Emergency contact = name, relationship, phone, alternate phone ('Emergency Contact Alt Phone'),
  email ('Emergency Contact Email'). DOB/address/emergency/alternates are private (self + admins).

## Private Docs in the Employee File (Nov 16 2026) ⚠ rules + storage
- Tab "🔒 Private Docs" (`privDocsLoad`, `privDocsHtml`, `privDocsUpload`, `privDocsOpen`, `privDocsDel`) — only for a real Super Admin
  (`isSuperAdminView()` and role superadmin; not custom roles, not the employee, not on your own record).
- Metadata in Firestore `privateDocs/{id}` {sid,name,cat (PRIV_CATS),date,notes,path,size,type,by,at} — read/write isSuperAdmin() only;
  never on the staff record (which all staff can read). Bytes in Storage `privateDocs/{sid}/{fileId}/{name}` — `isSuperStorage()`
  = will@ and michael@ only (comms@ deliberately excluded). Delete is permanent (confirm).

## Clinical Profile: Client Identities split out + side rail (Nov 16 2026)
- "Populations & Circumstances" is split. **Client Identities** step (`IP_CLIENT_IDS`: LGBTQ+, Transgender / Nonbinary, Gender
  Identity Exploration, BIPOC, Neurodivergent Adults, Religious / Spiritual) uses its own scale `IP_ID_LEVELS`: Affirming (stored "",
  everyone's baseline) · Experienced ("exp") · Specialty focus ("sf"); never declined. Values stay in IP_DOC.pop / IP_DOC.dx
  (`ipIdGroup`), so old profiles carry over (old Low → Affirming, old High → Experienced, via `ipNormMarks`). `ipMarked` skips
  identities; `ipIdMarked(doc,v)` lists them.
- **Life Circumstances & Special Populations** step (`ipCircHtml`): the rest of IP_POPS, grouped by `IP_CIRC_GROUPS` (Life stage &
  family · Occupation & service · Legal & forensic · Safety & acuity; anything new falls into "Other"), Low/Moderate/High/Prefer not.
  Diagnostic Realms no longer lists a Populations realm (`ipRealms` = IP_DX keys; identities filtered out of realm items).
- Every rating list starts with level descriptions (`ipLvLegend`, `IP_LV_DESC`); rows via `ipLvRow`.
- Intake Finder: identity concern → Specialty focus +4 ("★ Specialty focus"), Experienced +2; details list both.
- Layout (Michael picked "Layout 2"): top tabs replaced by a left rail (`.ip-layout`/`.ip-rail`): navy **New Client Request** panel
  with Yes / Not now (`ipReqSwitch` sets status, opens the full request screen — unchanged `ipRequestHtml` — flashes it and shows a
  "You switched… Confirm request" banner while unsaved; `ipReqConfirm` → `ipConfirm`), then numbered steps with a progress bar
  (Ages & Modalities · Client Identities · Life Circumstances · Diagnostic Realms · Your Identities (optional)). Tab keys: req, ages,
  cid, circ, spec, ident. No rules change.
- Nov 16: **New Client Request streamlined** (`ipRequestHtml`, CSS `.ip-req2`/`.ip-rsec`): white card, title + status pill, slim
  90-day goal line, three numbered sections (1 Openings: how many + offices · 2 Who you'd like: client-type chips (`.ip-pchip`,
  hidden checkbox) + note for Intake · 3 When you're open: hours grid + another site). Taking / Not taking is set from the navy rail
  panel (in-page buttons only show when it was never answered). Colour legend dropped (brushes are tinted); stale/never stamp slimmed.
- Nov 16: **"Other" items** on Client Identities, Life Circumstances and Diagnostic Realms (`ipOtherHtml(k)`, `ipOthAdd/Set/Del`,
  `ipOthNorm`, `ipOthList`): `IP_DOC.other={cid:[{n,v}],circ:[...],dx:[...]}` (≤12 each, name ≤80 chars), same level values as
  the built-in lists. Shown on Intake Finder card details ("Other"); not used for matching/scoring. Your Identities already had
  its "Anything else" box.
- Nov 16: **Office picker removed from New Client Request.** In-person hours on the main grid = the clinician's home site
  (`ipHomeSite(sid)` = their Team code when it's a site). `ipSave` writes `offices=[home]`; Intake Finder (`ifLoad`) fills empty
  `offices` from the home site. Other sites still go through "Another site" (extraSites) at the bottom.
- Nov 16: **Alternate email + Alternate phone are required profile fields** (`requiredProfileFields` with `private:true`; `cfgApply`
  adds them to an older saved list). `fieldApplies` only flags private fields when the viewer is an admin or the person themself
  (staffPrivate isn't loaded for anyone else). Employee File shows them as red "Missing" to admins (`pfM`).
- Nov 16: **Employee File edit form mirrors the view** (`buildRosterEditForm`): sections Contact · Personal · Emergency contact · Job ·
  Capacity (same order + labels as `pfDemoHtml`), then Licensure / Credentialing (marked "On the Credentialing tab"). Section headers
  use the view's `.pa-h` bar (`.ef-h`); field labels sentence case. Field ids/keys unchanged, so saveEdit is untouched.
- Nov 16: **Capacity dialog ↔ Employee File edit form.** If the edit form is open for that person with a different Date of Hire typed
  in, `capDlgOpen` uses it (`capDlgPendingHire`, `CAPDLG.hire`, `capDlgView` = record copy with the new date) and shows a note;
  `capDlgSave` writes the new hire date to the record together with the capacity change. `capEfSyncAfterDlg` then updates the open
  form (weekly, biweekly, hire date, capacity history `[data-caphist]`) so its Save doesn't send old values back.
- Nov 16: **Comp & Benes editing + checklist moved** ⚠ firestore.rules. Comp & Benes tab has "✏️ Edit / ＋ Add comp & benefits"
  (Super Admins; also Admin actions → Edit comp & benefits…): `compEditOpen` / `compEditSave`, fields `COMP_FIELDS` (rate2026, pay2025,
  inc2025, incdate2026, incnotes2026, compNotes; med, den, vis, benNotes) saved into kv `app_comp_data` [id] (Super Admin–only, unchanged).
  Date of hire shown there comes from the Employee File. **Compliance checklist** (handbook + HIPAA, `compChecklistHtml`) now sits at the
  top of the Non-Private Docs tab (admins); missing-item clicks go there. Rules: kv `app_comp_checklist` read/write moved from Super Admin
  to Admin (no pay data in it).
- Nov 16: **Benefits & premiums** (Homebase Settings → Billing & payroll → 🩺, Super Admins; `benRender`, `BEN`, `benSave`):
  `payrollConfig/benefitPlans` = {types:[{k,l}] (Medical/Dental/Vision + any added), plans:[{id,type,name,prem:{ee,es,ec,fam} monthly,
  notes}], share:{type:{full:%,part:%,basis:'plan'|'ee'}}, history}. Admin actions menu has ONE "Comp & Benes" item (edit button is on the tab).
  Comp editor enrollment per type (`compBenEditHtml`/`compBenRead`/`compBenSync`): plan | Waived, coverage tier, **start date**,
  **expected end date** → `COMP_DATA[id].ben={type:{plan,tier,start,end}}`, `benGroup` ''(auto from Capacity Tier: FULL/SAL full,
  PART/FRAC part)|'full'|'part'. Costs via `benCost` (premium × APP %, employee pays the rest). Comp & Benes tab table
  (`compBenViewHtml`): plan, coverage, dates ("Ends …" amber / ended rows faded and left out of the current total), premium, APP, employee;
  old sheet med/den/vis amounts still show when no enrollment is set. No rules change (payrollConfig + app_comp_data are Super Admin).
- Nov 16: **Intake Finder → Intake Birdseye** (page id still `intake-finder`; `renderIntakeFinder`). Side tabs (`IF_TAB`, `ifTab`):
  🎯 Match a client (`ifMatchTab`: compact client panel — who, needs typeahead over diagnoses/identities/circumstances/modalities, format+site,
  When grid and "Prefers a therapist who is…" (`IF.tid`, from therapists' own identities, +2.5 boost, never excludes) in collapsibles —
  then ranked cards + "Ruled out"), 🗺️ Openings by team (`ifTeamsTab`: KPIs + per-team table of who's taking, spots, virtual/in-person hrs,
  ages, freshness; not-taking collapsed), 🗓️ Openings calendar (`ifCalTab`: day × hour counts, format filter `IF_CALFMT`, click an hour →
  who's open `IF_CALSEL`), ⚠️ Profiles to update (`ifStaleTab`). Team chips (`IF.team`) filter every tab. Every name shows capacity
  attainment (`ifAtt`/`ifName`, cached in `IF_ATT`, colour = capStatusColor). Taking = status open; stale requests are flagged, not hidden.
- Nov 16 (pass 2): **Intake Birdseye restyle** — one stylesheet `ifbCss` (.ifb-*; old .if-* card/chip styles no longer used on this page).
  Rail with section title + counts + refresh/loaded time; one toolbar (team chips + attainment key "% next to a name = capacity attainment
  (year to date)" with 100%+/90–99%/<90% sample pills); each tab has a title + one-line description. Match: "The client" panel as label |
  controls rows (Who · Needs help with · Format/site), Days & times and therapist-identity preference as ＋ expanders; result cards
  (`ifCardHtml(row,ev,rank)`): rank, name + attainment, title · team · freshness, status pill (N spots / Not taking), reason tags, open hours,
  their note, shared identities, "Full profile". Team tables put "Sees …" under the name; column header "Clinician · attainment".

## Nov 16 batch: license pings, Office Utilization filters, Attainment Tracking, Leadership Dashboard archived
- **License update** (Employee File → Admin actions → Licensure → 🪪 Update license…; `licUpdOpen`/`licUpdSave`): license type, #, effective
  and expiration dates (writes License, License #, Lic Eff Date, Lic Exp Date + License Expiration), what changed, note; pings everyone holding the
  **Credentialing** role (new in CONFIG.roleOpts) and/or **Marketing** role (`licRecipients`) with a staffAlert (realm credentialing, kind license,
  level important) in their Needs your attention. Missing role → the dialog says so.
- **Office Utilization filters**: one row — date chips (This month/Last month/This quarter/YTD/Custom… shows date boxes) + Site and Day dropdowns.
- **Report Center → 🎯 Attainment Tracking** (tab key still `hours`; `rcAttainHtml`, `RCA` state, `rcaRows`, `rcaChanges`, `rcaCsv`): year-to-date
  attainment from capCompute — 5 tiles (attainment, hrs to catch up, under 90%, tier reviews, intake mismatches), site leaderboard (tdSiteStats;
  click = focus that site), clinician table (attainment + hrs, catch-up next 90 days, Intake request status/spots/new-client hrs from IF_DATA,
  checks: tier review, behind & not taking / no profile / new-client hrs below catch-up need / no spots, stale request, ahead & asking for more;
  views Everyone/Under 90%/Needs attention/Intake mismatch/Tier review; sort; CSV), capacity changes this year (_capHist), then the former Clinical
  Hours Analysis (`rcHoursHtml`) under "Clinical hours detail".
- **Leadership Dashboard archived**: nav hidden; `showPage('team-dashboard')` redirects to Report Center › Attainment Tracking. Its code
  (renderTeamDashboard, td*) is kept — tdSiteStats/tdTile are reused.
- Nov 16: **Documents & sign-offs moved to Homebase Settings** (Records → ✍️ Documents & sign-offs, Super Admins; `polSettingsRender` renders
  `polAdminHtml`, category filter chips `POL.catF`; `polRerender` refreshes settings or the library page). Same POL framework (versions, sign by,
  audience, pinned alerts, signed PDF copies, audit CSV). New: categories `POL_CATS` (Clinical policy, Employee Handbook, HR & employment,
  Compliance & privacy, Safety, Forms & agreements, Other) — clinical/safety show on Clinical Policies (`pol`), the rest on the Employee Handbook
  page's new first tab **Handbook & HR documents** (LIB_CAT `hpol`; `polPageOf`, `POL_CAT_PAGE`); **Signature required** toggle (`p.sign===false`
  = reference only: no sign-off, no alerts). Alerts/badges per page (`polMyTodo(page)`; badges on Clinical Policies and Employee Handbook nav).
  Staff pages show "⚙ Manage in Homebase Settings" for Super Admins (`polManage`, `polManageOne`). The old handbook book stays as the second tab.
- Nov 16: **Your Identities list**: added "Jewish" (Race, ethnicity & culture); removed "Faith-informed / religious practice" (group is now
  "Language"); new **Other** group — therapists add their own identities as chips (`ipIdentAdd`, ≤10, stored in ident.list; `ipIdentBuiltIn`
  tells custom from built-in). Older free-text `ident.other` shows as a removable chip there; an old "Faith-informed" pick shows under Other.
- Nov 16: **PDF reader for documents to sign** (`polAfterRender`, `polLayout`, `polRenderPage`, `polZoom`, `polScroll`, `POLR`): PDF.js 3.11.174
  (cdnjs, loaded on demand by `polPdfJs`) draws pages fit-to-width on canvases (lazy via IntersectionObserver), − / Fit / + zoom, "Page x of N".
  Signing unlocks only when the reader reaches the end of the last page; the signature records readToEnd, pages, readEndAt (policySigs stays
  under the 20-key rule). "Open in a new tab" no longer unlocks signing. Falls back to the browser viewer + 4-second unlock if PDF.js or the
  file can't load — **needs the bucket CORS from storage-cors.json** (same as signed copies). Statement now says "this document"; button "Sign".
- **Employee File → Non-Private Docs → Signed documents** (`pfLoadSigned`): every policySigs record for that person (admins or self) with
  category, version, when, signed-as, read-to-end, and "Signed copy" (`polDownloadSigned`; regenerates the copy if Storage read isn't allowed).
  The sign box and signed view say the copy is filed there.
- Nov 16: **Office Bookings overhaul** (`renderOffices` rewritten; `obCss2`, `obWeekHtml`, `obDayHtml`/`obDayWire`, editor `obEdNew`/`obEdOpen`/`obEdDraw`/
  `obEdSave`/`obEdRelease`, `obRetire`; old obOpen/obSave/obView modal removed). Toolbar: site chips, week nav, **Week | Day** toggle (`OB.view`),
  Just mine (`OB.mine`), Book/Request button, ⚙. **Week board**: offices × days (closed days hatched), bookings as pills, ＋ in each cell. **Day
  timeline**: offices × hours; drag across an empty row to book, drag a booking's edge to change its time (opens the editor to confirm).
  **Side panel editor** for everything: who (approvers), office, Weekly/One time, day(s) (new weekly can pick several → one doc per day),
  starts/ends on, start/end time, note; live clash check. Approvers save directly; editing a weekly booking that already started ends it
  yesterday and continues it as a new booking from today (history kept). Requests strip: Approve / Edit first / Decline. Therapists: edit or
  cancel own requests (delete + recreate); for approved bookings "Send change request" (pending, `replaces`) or "Give this office up…"
  (pending `release:true`); approving either retires the original (`obRetire`; `obDecide` handles release/replaces). No rules change.
- Nov 16: **News attachments** — post editor (`hbmNewsEdit`/`hbmNewsSave`) reuses the event attachment picker (HCAL.att/attKeep/attDrop,
  `hcalAttCommit(newsId)` → Storage refLibrary/{newsId}/att_*); saved as `files` on the kv app_news item; chips on news cards (`newsAttOpen`);
  deleted with the post. Upload needs a Storage-admin account (isBootstrap), same as events.
- **Reference documents**: Documents & sign-offs has "+ Reference document (no signature)" (`polEdit(null,true)`: signature off, category
  defaults to Employee Handbook, sign-by/audience hidden via `.pol-signonly`). Staff see "No signature needed" on the card and in the reader.

## Nov 17 2026 — Office booking blocks (placeholders)
- officeBookings doc with `block:true`, `sid:''`, `name` = the block label (required, ≤60 chars). Created only by approvers (CTM/Supervisor+/Admin) via the toolbar "🔒 Block" button or Who → "🔒 Block — placeholder, no person".
- Blocks hold the office: they clash like normal bookings and count as booked hours in utilization; excluded from Valant "used" accounting and `rcOfficeRecs` per-person stats (byPer key `blk|<label>`).
- Weekly or one-time. Rendered grey hatched (`obCls` → 'k', `obWho` prefixes 🔒). Therapists see it read-only with a "held by the CTM" hint.
- "👤 Assign to someone" converts a block to a normal booking (sets sid/name, `block:false`).

## Nov 17 2026 — Office booking approvers (per site)
- Homebase Settings → Office settings → "Who can approve at <site>": Admins/Super Admins always; checkbox for the site's CTM / CPM (title-detected, `obIsCtmOf`); plus "Also allow these people" (any active staff, any team).
- Stored in Firestore `officeApprovers/{site}` = {ids:[staffId], ctm:bool, updatedBy, updatedAt} via `window.officeApprStore` (all/set); loaded into `OB.appr` by `obLoad`. `obApprCfg(site)` → {ids, ctm}; `obCanManage(site)` uses it. Picked people also see that site (`obSitesVisible`).
- Saved with the rest of the site's Office settings (`obsSave`; draft `OBS.draft.appr`; UI `obsApprHtml`/`obsApprCtm`/`obsApprAdd`/`obsApprDel`).
- firestore.rules: new `isOfficeApprover(site)` lets picked people create/update/delete officeBookings at that site; `officeApprovers` read = signed in, write = Admin. **Rules deploy needed.**
- Note: Supervisor-level accounts still pass the rules at any site (unchanged); the CTM checkbox only controls the app UI.

## Nov 17 2026 — Event RSVP comments + Who's going
- RSVP comment box (optional, ≤500 chars) under the RSVP buttons on calendar event cards; saved with the RSVP click or via "Save comment". Private: stored separately in Firestore `eventRsvpNotes/{eid}__{sid}` = {eid,sid,note,at} (rsvpStore.notesMine/notesFor/setNote/removeNote). Only the author + Admins read.
- "Who's going" on every RSVP event card for everyone who can see it (`hcalWhoHtml`): Going chips (you first, +guests, first 10 then "+N more"), Maybe names. Names only, never comments. `hcalRsvpLoadAll` now runs for everyone from `hcalLoad` (RSVP events ended ≤14 days ago).
- Organizer "See responses" modal has a Comments section; CSV gains a Comment column.
- firestore.rules: `eventRsvps` read opened to all signed-in; new `eventRsvpNotes` match. **Rules deploy needed.**

## Nov 17 2026 — Needs your attention sections, alert statuses/threads, full event view
- My Homebase → Needs your attention now has sections (`.hs-sec` / `.hs-secb`, hidden when empty by `homeWatchAlerts`):
  **Practice alerts** (`home-practicealerts` + individual alerts in clinical/documentation/hr/credentialing/compliance realms → `home-adminalerts`),
  **Billing & Ops alerts** (realms in `SA_OPS` = billing, scheduling, it, other → `home-opsalerts`), **Your to-dos** (`#home-todo`: everything else).
  Only to-dos rotate in the ticker (`homeAlertsClamp`); the header count covers all.
- staffAlerts gain `st` ('seen'|'working'|'question'|'moretime'), `stAt`, `eta`, `thread[{who:'emp'|'iss',name,kind,text,at}]` (≤40), `newFor` ('iss'|'emp'|''), `issuedBySid`.
  Employee row (`saEmpRow`, state `HSA`): status buttons + Mark done; Question / Need more time / Reply open an inline box. Issuer: `homeLoadAlertUpdates` (`#home-alertupd`, alerts they sent with `newFor:'iss'`; legacy alerts match by issuedBy name) → `saThread` modal (reply, Mark resolved). Status pills + "Updates" also in the Employee File alert list (`saList`) and Homebase Settings → Practice alerts.
- firestore.rules: staffAlerts employee update may touch status/ackAt/ackBy/st/stAt/thread/newFor/eta (validated). **Rules deploy needed.**
- Full event view `hcalOpenEvent(eid)` (`#hcal-ev`, state `HEV`): picture, details, PDF attachments rendered inline with PDF.js (first 6 pages, click = open full size; iframe fallback), other attachments, RSVP + comment + Who's going (`#hev-dyn`, refreshed from `hcalPaint`). Opened from the event title / "Open event →" on calendar cards and the RSVP alert. `hcalCmEl` scopes the comment box to the open view.
- PDF.js preview of Storage files needs the bucket CORS (`storage-cors.json`, gsutil) — otherwise it falls back to the browser viewer.

## Nov 17 2026 — Office permissions in Roles & permissions
- New abilities (PERM_CAPS / `PERM_OFFC`): `approve-offices` (approve/decline, book for others, blocks — every site) and `manage-offices` (Homebase Settings → Office settings: offices, names, notes, order, hours/open days, per-site approvers). Any level can be given them.
- Roles/levels saved before this have no `offCaps` flag → keep the old rule (Admin level and up have both). Saving a role/level sets `offCaps:true`; the editor pre-ticks both for legacy Admin/Super Admin records (`permOffcLegacy`).
- `obCanManage` = hbCan('approve-offices') || per-site approvers (officeApprovers/{site}) || site CTM/CPM. Office settings section + the ⚙ on Office Bookings follow hbCan('manage-offices'); `canSeePage('admin')` allows it too.
- Server copy: `officeApprovers/_perm` {approve:[staffId], manage:[staffId]} written by Admins (`obPermSync`, on every Roles & permissions save and when an Admin opens Office settings; `permCanFor(s,cap)` computes effective abilities). firestore.rules `officePermHas('approve'|'manage')` lets those people write officeBookings, officeApprovers/{site} (not _perm) and kv app_office_rooms / app_office_cfg. **Rules deploy needed.**
- The approvers card in Office settings lists everyone with "Approve office bookings" (link to Roles & permissions).

## Nov 17 2026 (later) — Needs your attention simplified; "alerts" → "notifications" in the UI
- The Practice / Billing & Ops / To-dos sections were too busy: Needs your attention is one list again (all notifications + to-dos, critical pinned, rotating, "Show all"). Practice news stays its own card.
- Notification rows are compact (`saEmpRow`): right side **Respond ▾** (opens the status chips: Seen / Working on it / I have a question / Need more time) and **Done ✓**; the current status shows as a small pill; the thread collapses to "💬 N messages" (`saThrToggle`, `HSA.thr`); an unread reply from the sender shows inline with Got it / Reply. Rotation pauses while a response panel (`.sa-pan`) is open. Functionality unchanged.
- Admin-facing wording now says "notification(s)" (Practice notifications, Send a notification, Notifications & flags, Send notifications to employees …). Code names, Firestore collections (staffAlerts, kv app_practice_alerts) and the `issue-alerts` capability key are unchanged.

## Nov 17 2026 — Handbook & Manuals (merged page) + document views
- Employee Handbook and Clinical Policies & How-To Manuals merged into ONE page: My Homebase → **Handbook & Manuals** (page id stays `clin-policies`, nav `#nav-clin-policies`; `showPage('handbook')` and `clin-howtos` redirect to it). Tabs: `hpol` Employee Handbook · `pol` Clinical Policies Manual · `chowto` Clinical How-To Manual ("Coming soon" card + any documents placed there). Only those three tabs (extra tabs for handbook chapters / How-To drafts / old manual removed Nov 17 at Michael’s request — their library content is kept, just not shown). Custom roles that had the old `handbook` page still get the merged page.
- Documents carry `sec` ('hpol'|'pol'|'howto', `POL_SECS`) and `order`; `polPageOf` uses `sec`, else the category mapping. Nav badge = all documents to sign.
- Homebase Settings → Documents & sign-offs: section + category filters; rows grouped by section with ↑/↓ (`polReorder`), Move (`polMove`), signature on/off (`polToggleSign`), Stats, Edit (section, category, signature, sign-by date of the current version), Delete (`polDelete`: hard delete when nobody signed; otherwise `status:'deleted'` — hidden everywhere but kept so signed copies in Employee Files still open). `policyStore.remove` added.
- Views: `policyViews/{pid}__{sid}` {pid,sid,v,first,last,n(increment),readToEnd,endV,endAt,pages,name} written when someone opens a document (`polViewLog`) and when they reach the end (`polViewEnd`). Stats: "👁 viewed X/Y" per row; the document's Stats page has **Who has opened it** (filters, CSV) for everyone in its audience, signed or not; reference-only documents show views + versions. firestore.rules: new `policyViews` match (own write, Admin read). **Rules deploy needed.** Views count from Nov 17 2026.

## Nov 17 2026 — Capacity chart data labels
- Capacity chart (`dataLabels` in the cumulative chart builder): each quarter benchmark is labelled "Q1/Q2/Q3 goal N", the year-end benchmark "Year-end goal N" (bold navy), and each COMPLETED quarter gets "Actual N (x%)" at its last plotted pay period (status colour). Labels go up-left / down-right of their point (both lines rise to the right) and swap sides when actual is above the goal so they don't collide; white halo via paint-order stroke. The in-progress quarter keeps the existing "Through PPn · N hrs" marker.

## Nov 17 2026 — Standard KPIs (note completion + no-shows)
- One set of KPIs everywhere (`kpiRates`, `kpiCardHtml`, `kpiSitesTableHtml`, CSS `kpiCss`): **Note completion** = notes signed after 24 hrs (count + % of signed notes; `late24` = signed > 1 calendar day after the session) and avg days to sign, each vs practice; **No-shows** = no-show rate (paid + unpaid ÷ sessions + no-shows) vs the person's site and vs the practice. Lower is better for all three.
- Where: Capacity Dashboard detail (replaces the old 6-tile "Progress this year"; sessions-by-type table kept), Capacity Dashboard overview bottom (`#cap-kpi`, practice + each site), Pay Period Snapshot (`#ps-kpi`, the person's YTD through the shown period), My Team (top tiles, "team vs practice" rows, per-person columns "after 24 hrs" and "no-show · site"; Late-notes flag = ≥20% signed after 24 hrs (≥40% needs action)), Report Center → **✅ KPIs** tab (practice, sites, each clinician).
- Data: `ppuProgressOf` counts `late24`; `app_practice_stats[ppId]` gains `late24` + `bySite{team:{sessions,noShows,signed,daysSum,late24,unsigned,clinicians}}`; `app_team_stats` gains `late24`. Older closed periods are rebuilt from their frozen snapshots by `kpiBackfill()` (Super Admin; runs automatically once when a Super Admin opens Capacity Dashboard / Report Center → KPIs and data is missing; also a "↻ Rebuild KPI history" button). No rules change.

## Nov 18 2026 — Repeating events
- Event editor: **🔁 Repeats** (Does not repeat · Every day · Every weekday · Every week · Every 2 weeks · Every month (same date) · Every month (same weekday, e.g. 2nd Tuesday) · Every year) + **Ends** (Never · On a date · After N times). Stored as `ev.repeat={f,until,count,skip[]}` in kv/app_events (no new collection, no rules change).
- Occurrences are virtual: `hcalOccDates(e,to)`, `hcalOcc(e,date)` → id `'{seriesId}@{date}'`, `sid`=series, `occ:true`; RSVP-by / reminder dates shift with each date. `hcalExpand(list,from,to)` is used by the calendar (month dots + list), RSVP loading and the RSVP reminder; `hcalFind(id)` resolves an event or occurrence everywhere (event view, RSVP, comments, attachments). Each occurrence has its own RSVPs, comments and Who's going (eventRsvps ids use the occurrence id).
- Calendar "Coming up" shows a repeating event's next date only (pick a day to see others). Cards/event view for an occurrence: **Edit series**, **Skip this date** (`hcalSkipDate` → `repeat.skip`), **Delete series**; skipped dates can be restored in the editor. Homebase Settings → Events lists the series with its repeat text (upcoming until the series ends: `hcalSeriesLast`).

## Nov 18 2026 — Fix: "Edit their own profile" button not showing
- The "✏️ Update my information" button was only rendered at the very bottom of the Employee File (`#m-actions`), so people with the ability never saw it. It now also sits in the profile header (`#m-self-top`, `selfEditButtons(p)`), cleared when other records/applicants open.
- `selfEditAllowed` also accepts the record a Super Admin is "viewing as" (so testing via View-as matches what the employee sees), and the button re-checks once Roles & permissions finish loading (`loadPermRoles().then(...)`) in case the file opens first.
- Reminder: a custom role's own abilities decide for people in it — tick "Edit their own profile" on that role too, not just on the access level.

## Nov 18 2026 — Permissions rebuild (in progress)
- Plan (approved): Stage 1 inventory → Stage 2 real Roles & permissions screen in practice mode (templates + per-person, "What would change" report) → Stage 3 app switch with Super Admin on/off toggle (bootstrap accounts always full) → Stage 4 server rules accept old roles OR new perms, then old removed → Stage 5 cleanup.
- Model (from the approved mockup, `Claude outputs/permissions` + /mnt/user-data/outputs/permissions-mockup.html): areas × {Doesn't see, View only, Manage} × whose data {own, supervisees, site, all}; templates Everyone (auto), Super Admin (Manage on everything, locked), SLT (auto from Senior Leadership; no other SLT pay rates; can't grant Super Admin or 🔒 items), Leadership, CTM/CPM, Clinical Supervisor, HR, Billing, Credentialing, Intake, Front Desk/Ops, Marketing; a person can hold several (widest wins) + per-person tweaks; change log.
- Michael's rule: at go-live everyone except Super Admins starts at the lowest level (Everyone baseline) unless assigned in practice mode.
- Stage 1 inventory: `Claude outputs/permissions/stage1-inventory.md` (268 app checks in 162 functions, all mapped; rules blocks mapped; flags listed).
- Stage 1 decisions (Nov 18): go-live = Super Admins only keep full access; new areas added: Private personal details, CAQH & PECOS logins 🔒, Supply Ordering, Therapy Thrive; "See it as" stays Super Admin-only (not a permission); clearing a pay period's hours lives under Payroll Processing (Manage).
- **Stage 2 built (practice mode):** Homebase Settings → "🧪 Permissions (new)" (section `perm2`, shown to whoever can manage roles). Code: `PV2_CAT` (areas: [key,name,[view text, manage text],levels,scoped,🔒]), `pv2Defaults()` (12 templates; others start from Everyone), `pv2Load/pv2Save` (kv/app_perm_v2 {tpl, ppl:{sid:{tpl:[],ov:{}}}, log}), `pv2TplOf` (Everyone + SLT auto from Senior Leadership role + Super Admin from level + assigned), `pv2Eff` (widest wins; per-person overrides; Super Admin can't be overridden), `pv2Suggest` (templates suggested from title/service types), `pv2Today` (today's access per area, evaluated as the person by temporarily swapping currentViewer/currentRole/VIEW_AS_ID — approximate), `pv2Diff`, UI `pv2Render/pv2Paint` (tabs Templates · People · What would change · Change log), `pv2Set` (🔒 rows need a Super Admin editor; SLT detection via `pv2Editor`). NOTHING reads these settings for access yet — Stage 3 adds the switch.
- Nov 18: the new screen IS "🔐 Roles & permissions" in Homebase Settings (section `perm2`); the old screen moved to "🗂 Current roles (in effect now)" (section `roles`) with a banner pointing to the new one. Profile Admin-actions link and Office settings link go to the new screen.
- Nov 18: Roles & permissions uses the mockup's row layout (area name | three boxes | whose data); on that section Homebase Settings' menu folds into a row across the top (`.hbm-wide`) to give the grid room; template/people lists are chip rows above.

## Nov 18 2026 — Site safety: panic buttons & safety protocols
- My Homebase → Your Site & Emergency has a red "🚨 Panic button & safety protocols" button → popout (`safetyOpen`, `#safety-modal`) with a quick-action banner and two tabs: Panic buttons · Office Safety Policy (Michael's text, lightly formatted). Print button prints both.
- Text in kv/app_safety_doc {panic, policy, updatedAt, updatedBy}; defaults `SAFETY_DEFAULT` in code (people named by ROLE only — names go in via the editor, never in code). Rendered with `libRender` markdown.
- Edit = `safetyCanEdit()` (manage-homebase today). New permission area `safety` ("Site safety: panic buttons & protocols", View only / Manage; Everyone = View; Front Desk/Ops = Manage).
- Nov 18: "Update own demographics" set to Manage on the NEW Roles & permissions screen now works immediately (bridge in `selfEditAllowed` via `pv2Eff(p).selfdemo`; PV2 loads when an Employee File opens). Old ability `edit-own-profile` still works too. Form = SELF_FIELDS only (names, pronouns, DOB, address, alternate phone/email, emergency contact) — no start date, title, team, capacity or pay. TODO Stage 4: tighten firestore `staff/{sid}` self-write to those keys (today rules let a person write any field of their own staff doc; other self-service writes like CEU must be whitelisted first).

## Nov 18 2026 — First Date Working in Office + 90-day ramp
- New profile field `First Office Date` ("First date working in office", clinicians; shown under Date of hire; edit form `#ef-office`, date input). `capRampStartRaw(s)` = First Office Date, else Date of Hire (silently).
- Capacity goal is 0 before the ramp start; ramp = 90 days in 30-day steps from it (`rampFraction`: 1–30 25% · 31–60 50% · 61–90 75% · 91+ 100%). `capHireDate`, `daysSinceHire`, `capRampEnd` (+90), `capRampCheck`, `capUsesRamp` (90), starting-capacity and capacity-dialog "From the start" all use the ramp start. Goal cache key includes First Office Date.
- `ONBOARDING_DAYS` = 90: Onboarding→Active promotion, `isRamping` flags ("New hire — ramping up"), HR tiles count from the ramp start. Hire date still drives anniversaries, tenure, raises etc.
- Existing ramping clinicians' goals change (longer, slower ramp) — expected.

## Nov 18 2026 — Signing: no scroll gate + click-to-sign legal name
- Signing a document no longer requires scrolling to the end of the in-page reader (people may read it in the "Open in a new tab" pop-out). The statement checkbox and name field are enabled immediately; reaching the end in the reader is still recorded on the signature (readToEnd/pages/readEndAt) when it happens.
- Name field offers their legal name (`staffLegalName`) as a datalist suggestion plus a "✍ Sign as <legal name>" button (`polUseName`) that fills it. The existing mismatch confirm still applies if they type a different name.

## Nov 18 2026 — Fresh start at capacity changes
- Any Weekly Capacity change (up or down, always automatic, applies to changes already entered) forgives the shortfall built up before it: at the start of the pay period containing the change, the cumulative goal drops to the hours actually credited by then (if behind); being ahead is kept. Only applies once all pay periods before it have hours entered.
- Code: `capActualPeriods`, `capGoalTables(s)` → {raw, adj, forg}; `capGoalTable`/`capGoalTo` = adjusted (attainment, benchmarks, annual goal, chart pace, catch-up); `capGoalToRaw`/`capGoalBetween` = true day goals (per-pay-period "expected", Report Center windows). `capForgiven(s)` lists forgiven hours; shown in the dashboard's "goal is adjusted" note. Cache key includes the person's entered hours.
- Example: 25→15 hrs/wk on 7/6 with 450 of 570 hrs done → year goal 450 + 342 = 792 (120 hrs forgiven); if ahead (600), goal stays 570 + 342 = 912.
- Nov 18: "First date working in office" renamed **First Client Day** everywhere it shows (data key stays `First Office Date` — no migration). New profile field **Orientation date** (`Orientation Date`, everyone, date input `#ef-orient`) — stored only, not used in any calculation yet.
- Nov 18: Roles & permissions no longer autosaves — edits are staged (`pv2Stage`, PV2.pending/dirty) and saved with Save bars at the top (sticky) and bottom (`pv2SaveBar`, `pv2Commit`, `pv2Discard`); leaving the section with unsaved changes asks first.
- Nov 18 (later): "Update own demographics" now defaults to **Manage** on the Everyone template (one-time upgrade of saved settings unless the Everyone row was deliberately changed; flag `selfdemoV2`). Everyone sees "✏️ Update my information" on their own file; set View only on a template or person to block it. Admins (edit-profiles) still use the full editor.

## Nov 18 2026 — Permissions Stage 3 + 4: the app AND firestore.rules follow the new Roles & permissions ⚠ rules
- **Switch:** `kv/app_perm_v2.on` (missing = ON) + server copy `permConfig/live.on`. Roles & permissions shows a banner with
  "↩ Switch back to old roles" / "Turn new permissions on" (Super Admins, `pvSetOn`). Off = the old access levels + custom roles,
  in the app and the rules, instantly. The app runs on the SAVED copy (`PV2.live`, `pvSetLive`), never on unsaved edits.
- **App (Stage 3):** core helpers next to `currentRole()`: `pvOn`, `pvIsSA` (Super Admin level / bootstrap / previewing the SA template),
  `pvMe` (effective map, cached), `pvLv`, `pvSc`, `pvCan(area,lv)`, `pvSees(area,lv,sid)` (whose data: own / supervisees / site = Team / all; View uses the widest scope of any template that shows the area (`vsc` from `pv2EffIds`), Manage the scope that came with Manage),
  `pvIds`, `pvWide`, `pvSolo`. Drop-ins used at every former admin check: `pvA(area,lv,sid)` (was isAdminView), `pvS(area,lv,sid)`
  (was isSuperAdminView), `pvAllA` (needs whose data = all) — each returns exactly the old check when the switch is off.
  With it on: `isAdminView()`/`isSuperAdminView()` = Super Admin only (there is no Admin), `currentRole()` = 'superadmin' | 'therapist',
  `hbCan(cap)` maps to areas (`PV_CAPMAP`; profile abilities check the open Employee File, `PV_TGT` via `pvSetTgt` in openRoster/closeDetail;
  SLT never sees other SLT members' comp), `canSeePage` → `pvPage` (`PV_PAGE` page→area), `visibleStaffIds(area)`, `clScope` (team area),
  `hbmSections` → `pvHbmSections` (one area per settings section), office/calendar/safety/library/intake helpers.
  `pv2Today` evaluates the OLD rules (`PV_FORCE_LEGACY`). `pv2Eff(s,D)` / `pv2EffIds(ids,P,D)` / `pv2TplOf(s,D)` take the data set.
- **Identity:** boot loads `pv2Load()` before `__applyIdentity`. With the switch on only real Super Admins (`window.PV_REAL_SA`: level
  superadmin or bootstrap) get ADMIN_SESSION / god view; everyone else sees Homebase as themselves. `saveStaffArray` lets non-SA
  writes through for records in their Roster / Private details / CAQH Manage scope (`pvStaffWriteOK`); `syncUserRoles` lets
  Roster = Manage create a NEW hire's userRoles entry at Therapist level only.
- **See it as:** top-bar menu lists every template (`setViewAs('tpl:<id>')` → `PV_PREVIEW`, shown on your own record). The preview
  build's "See it as" lists Super Admin + each template (CTM on "Sample CTM", Clinical Supervisor on "Sample Supervisor", others on
  "Sample Therapist") + old roles (only meaningful when switched off).
- **Server (Stage 4):** the app writes `userPerms/{email}` = {sid, lv:{area:1|2}, vsc/msc:{area:'sup'|'site'|'all'} (whose data for viewing /
  managing; missing = own), vids/mids:{area:[staffId]} (supervisees / same-Team list), team} for every staff member (`pvDocFor`, `pvPublish`, `window.permStore`) on every Save, and a Super Admin's
  sign-in republishes when anything changed (signature `pvHash`; teams/supervisors/hires). firestore.rules: `permsOn()`, `pvLv(a)`, `pvSc(a,n)`,
  `pvAll(a,n)`, `pvFor(a,n,sid)`, `pvSite(a,site)`; while on, `isAdmin()` = Super Admin and old Supervisor grants (`isOldSupervisor`,
  `officePermHas`) stop. Every block now also accepts the matching area (see the comments in firestore.rules; kv keys via `kvArea`).
  `userPerms` write = Super Admin, or Roles & permissions = Manage for others (not yourself); `permConfig` write = Super Admin.
- **Self-write tightened (always):** your own `staff` doc may only change Legal/Preferred Name, Pronouns, Clinician (display name),
  `_ceus`, `_files`, and Employee Status → 'Active' (the auto promotion); names need "Update own demographics" = Manage when on.
  Own `staffPrivate` write needs that too when on.
- **Known limits:** Storage rules still use the hardcoded bootstrap accounts (no Firestore lookups in this project's Storage rules), so
  uploads to library/event/private-doc storage paths stay with those accounts. Blob keys (kv app_comp_data, app_comp_checklist) can't be
  split per person — they need whose data = All. Collection-wide reads (e.g. everyone's private details, all notifications) need whose
  data = All; site/supervisee scopes work per document. 🔒 rows are protected in the app; the rules trust whoever can save Roles &
  permissions. A few screens have no read-only mode yet, so their View = Doesn't see (Payroll Processing page, Insurance Catalogue,
  Benefits, Payroll Settings need Manage). Firestore emulator wasn't reachable from the build machine, so the rules were reviewed by hand.
- **Deploy:** `firebase deploy --only hosting,firestore:rules --project advance-intranet`. Right after: a Super Admin signs in (publishes
  everyone's permissions + switches the server on), then assigns templates in Roles & permissions → People and Saves.

## Nov 18 2026 — Leave of absence tied to Status
- The leave dates (`staff._leaves`) drive "On Leave": `effectiveStatus` shows On Leave while a leave covers today and goes back to
  Active/Onboarding once every leave has ended (`staffLeaveNow`, `staffLeavesAllEnded`); saving leave dates also sets the stored
  Employee Status (`staffLeaveSyncStatus`). The roster status pill now uses `effectiveStatus`.
- Employee File edit form: choosing (or keeping) Status = On Leave always shows the leave date fields — a new leave, or the
  current one to change (`staffLeaveCurrentIdx`); a leave can't be saved without a first day.
- One leave editor: **⏸ Leave of absence…** (`leaveDlgOpen` / `leaveDlgSave`) — Admin actions, the edit form link, and Capacity
  adjustments (+ Leave / Set return) all open it (date inputs, several leaves, overlap check). Old prompt versions kept as *Old.
- Capacity Dashboard → Capacity Attainment by Week: pay periods with leave days show ⏸ ON LEAVE (· N days when partial); a fully-on-
  leave period shows 0 expected and an ON LEAVE pill instead of OVER/UNDER, and appears even when payroll recorded no hours (`capPeriodRows` leaveDays).

## Nov 18 2026 — Renames
- **Report Center → Insights & Reports** and **Homebase Settings → Homebase Control Panel** everywhere they show (nav, page titles,
  tour, links, help text). Page ids (`report-center`, `admin`) and code names (`rc*`, `hbm*`) are unchanged. Older notes in this file
  still use the old names.
- Nov 20: Handbook & Manuals fix — switching tabs while a document was open kept showing that document (POL.open survived the tab
  change). `libSwitch` now clears `POL.open`/`POL.adm`, and `polRender` drops an open document that doesn't belong to the current tab.

## Nov 22 2026 — Capacity Dashboards fill from uploaded (not yet closed) pay periods
- Before: clinical hours reached the Capacity Dashboard only when a pay period was CLOSED (`ppuWriteCapacity` at close).
- Now: every open pay period of the capacity year that has a Valant upload is computed exactly like Payroll Processing and its hours
  are written as PROVISIONAL (`capProvWrite`, `capSyncOpenPeriods`; marker `CLINICAL_HOURS_DATA.prov[idx]`). It runs 1.5 s after
  Payroll Processing computes an open period (upload, links, corrections, approvals), once per sign-in for people who can manage
  Payroll Processing, and from Capacity Dashboard → 🗓 Pay periods → "↻ Update from uploaded pay periods". Closing replaces them
  (prov cleared). Pay-period rows show "NOT CLOSED YET".
- Safety: `capLoadPersistedHours` / `capLoadPersistedGroupHours` no longer write the empty built-in copy to Firestore when a read
  fails (that could erase everyone's hours), and `ppuWriteCapacity` re-reads the saved hours before writing.
- flows.js: the office-booking flow now books in next week (this week's cell could be in the past).

## Nov 22 2026 — Capacity changes: tier change, notes, part-time → full-time ramp
- Change capacity dialog (`capDlgBody`) has **Capacity tier** (current tier + "New tier" select; a different tier = tier change,
  also sets the profile's Capacity Tier) and a **Note** (≤400 chars). Saved on that `_capHist` entry: `tier`, `tierOld`, `note`,
  `ramp`, `by`, `at` (`capDlgSave`). Lists show them (`capHistExtra`); the dashboard's "goal is adjusted" banner (`capAdjustNotes`)
  lists each change with its tier change, ramp and note — seen by the clinician, their leaders and admins.
- **Part-time → full-time ramp:** Part Time/Fractional → Full Time/Salary with more hours (`capTierRamps`) gets a 60-day ramp from the
  start date (`CAP_TIER_RAMP_DAYS`): days 1–30 = old + ½ of the increase, 31–60 = old + ¾, full from day 61 (`capWeeklyAt`, entry
  `ramp:{old,days}`). The dialog shows the steps and the goal effect includes them (`capEfEffect(..., newTier)`). Other increases take
  effect immediately. Not applied to "From the start" (starting capacity — the new-hire ramp covers that).
- Nov 22: Leave in the dashboard notes — each leave now reads like "Leave of absence 8/24 – 10/4 (6 weeks): no clinical hours are expected on
  leave days, so the goal line stays flat during the leave and this year's goal is N hrs lower than it would have been. Note: “…”"
  (`capLeaveNoteText`; N = the day goals the leave removed within the capacity year). Leaves can carry an optional note (≤200 chars,
  `_leaves[].note`) from the Leave of absence window or the edit form (`#ef-leavenote`); the UI asks to keep it general (no medical details).
- Nov 22: My Homebase → Your Site & Emergency is smaller: emergency numbers fold into one line (label · 911 · Show ▸; open/closed
  remembered in localStorage `hb_em_open`; `homeEmergencyCollapsed` wraps `homeEmergencyInner`, site picker still inside). The panic
  button stays visible. **My office** (this week's bookings, Book an office, Calendar) moved into this card (`homeOfficeSecHtml`, same
  `#home-ob` loader); the separate My office card beside the capacity card is gone (`homeCapRowHtml`).
- Nov 22 (later): **🚨 Emergency & Safety page** (page `safety`, nav under My Homebase, open to everyone; `safetyPageRender`/`safetyPaint`):
  red 911 + panic-button banner, emergency numbers card with site picker (`safetyNumbersHtml`, `SAFETY.site`: 911, site police/fire,
  crisis lines, leadership on call, address), and tabs Panic buttons · Office Safety Policy (editable with Site safety = Manage) · Crisis
  guide (the old Crisis & Safety page's Clinical Response Guide, `#crisis-proto`, `safetyCrisisHtml`). `showPage('crisis')` redirects
  here; `safetyOpen(tab)` now opens this page (the popout is retired). Your Site & Emergency widget shows one line instead
  (`homeEmergencyLine`: 🚨 Emergency · 911 · "Emergency & safety page →"); `homeEmergencyCollapsed` is unused.
- Nov 22: Locations (Homebase Control Panel) buttons renamed for clarity — **+ Add location**, **Change**, **Deactivate…** / **Reactivate**
  (same `locEdit` / `locClose` / `locReopen`). Open locations with no offices (e.g. RSTI) get **＋ Add offices** (`locEdit(code,true)`
  focuses "Offices for booking"); saving creates Office 1..N in kv app_office_rooms, which gives the site its Office Bookings calendar.

## Nov 22 2026 — Group control panel + Meeting & admin time settings ⚠ rules
- Homebase Control Panel → new side-menu group **Groups & meetings** (Meeting & Admin Time = Manage under new permissions; Admins in
  the old roles):
  - **👪 Group control panel** (`hbmRenderGroups`, list + edit modal `grpEdit`/`grpSave`/`grpDelete`): kv `app_groups` {items:[{id,name,
    code (Service Code Workbook group code), status active|paused|ended, site, format, dow (0=Mon), start, startDate, endDate, leaders:[sid],
    notes}]}. Filters Active/Paused/Ended/All + site. "Current" = active and today inside its dates (`grpIsCurrent`, `grpCurrent`).
  - **🕒 Meeting & admin time settings** (`hbmRenderMtgSet`, `recmEdit`/`recmSave`/`recmDelete`): kv `app_mtg_recurring` {items:[{id,name,
    type (a CONFIG.meetingTypes label → pay rate), sched (text), start, mins, teams:[] (empty = everyone), status active|inactive}]}.
- Meeting & Admin Time page now has two tabs (`MTG_TAB`, `mtgTabsHtml`): **👪 Log a group I led** (group-session type only, auto-selected;
  "Group" is a dropdown of ALL current groups + "Other (not listed)" — `mtgGroupSelHtml`/`mtgGroupPicked` fill the service code and usual
  start time) and **🕒 Meetings & admin time** (all other types). Group prep & admin also picks from current groups. Choosing a kind of time
  that has recurring meetings shows "Which meeting?" (`mtgRecmPaint`/`mtgRecmPicked`: fills start + length). The chosen group / meeting
  name is saved in the entry's existing `group` field (no new key — meetings rule caps fields at 20). Editing an entry opens the right tab.
- firestore.rules: `kvArea` maps app_groups / app_mtg_recurring → 'mtg' (Manage writes). **Rules deploy needed.**
- flows.js: group-session flow uses the new tab + "Other".
- Nov 22 (later): "Log a group I led" simplified — service code is only **In person · 90853 (G 90853)** or **Virtual · 90853 (GV 90853)**
  (two buttons, `mtgSetGCode`, hidden `#mtg-gcode`), plus Attended, plus **Date only** (no start/length; the entry stores the group's usual
  start time from the Group control panel if it has one, else none; always 60 min). Group control panel: no code picker — "In person or
  virtual" sets the code (`grpCodeOf`); blank = the leader picks each time. `mtgClock('')` returns ''.
- Nov 22 (later): Meeting & Admin Time form redesigned (Michael picked "form + summary card", both tabs): fields in a two-column grid on
  the left (`mtgFormCss`, `.mf-*`), a sticky "You're logging" card on the right with the live summary (`mtgDurPreview` → `mtgSumCard`
  rows; missing items in amber) and the Submit buttons. Groups: Group · Date · Clients who attended (−/+ stepper, `mtgHcStep`) · In person /
  Virtual segmented (90853) · note. Meetings: "Kind of time" is a dropdown (`#mtg-type`, `mtgPickTypeSel`; `mtgCurType` reads it first) with
  its description under it · Which meeting? · Which group? (prep) · Date · Start time · How long chips · note. Today/Yesterday chips removed.

## Nov 22 2026 — Capacity Dashboard detail redesign (Michael picked option 1 of capacity-options-4) ⚠ rules
- `capDrillHTML` layout (`.cdx-*`, `capCdxCss`): top row = attainment ring + text | the "hours to add" catch-up callout; full-width chart
  card with a **View** dropdown (`capViewSet`, `CAPV.view`): Year to date (the existing cumulative chart with its quarter/year-end/actual
  data labels) · Over/under by pay period (diverging bars from `capPeriodRows`, value labels, leave bars, click → `prOpenSheetForPP`) ·
  No-shows (stacked charged 11111 / not charged 11112 per pay period, bar height = rate, dashed practice average) · Groups (90853 count)
  · Session types (individual / couples-family / groups). Then a quarters row (goal vs actual; current quarter = quarter to date), then
  tabs (`capTabSet`): Sessions & clients (pie + sessions-by-heading + the old hours breakdown) · No-shows & notes (explicit sentences vs
  site and practice averages, charged vs not charged) · How your goal is figured (`capAdjustBannerHtml` + admin Capacity adjustments,
  moved out of the detail header) · Pay period table. Graph notes at the bottom.
- Session kind (`capLineKind`): group = 90853 / "G "/"GV " codes / logged groups / group headings; couples = 90846, 90847, COUPFAM codes or
  Couples/Family headings; everything else individual. No-shows and supervision are left out of session counts.
- Data: `capVLoad(sid)` reads the person's latest ppu payStatements per pay period (so the extra views and tabs show for the clinician,
  leaders with Pay Period Snapshot access to that person, and Super Admins; others see a short explanation) + kv app_practice_stats
  (practice + bySite[Team]). Cache `CAPV.data[sid]`.
- **Graph notes:** Firestore `capNotes/{id}` {sid, by, byName, date, text ≤400, vis 'all'|'lead', at} via `window.capNoteStore`
  (`capNotesLoad`, `capNoteAdd`, `capNoteDel`). Writers: the clinician (always 'all'), their leaders (Capacity Dashboard view of that
  person) and admins, who choose "Everyone who sees this dashboard" or "Leaders & admins only". Delete: author or admin. No edits.
  firestore.rules: new `capNotes` match + `capLead(sid)`. **Rules deploy needed.**
- Nov 22 (later): Sessions & clients pie restored to the approved mockup — five slices (`capLineKind5`, `CAP_K5`): Individual 60 min
  (90837) · Individual 45 min (90834) · Family / couples · Groups (90853, with session count) · Intake & other; right side = sessions this
  year, individual/family credit hrs and group credit hrs (sum of statement `clin`, stored in hundredths). The chart's View dropdown has a
  pulsing orange "NEW ⟶" tag + orange border until `CAP_VIEW_NEW_UNTIL` ('2026-12-22'; `capViewNewOn`) — it disappears on its own.
- Nov 22 (later): Clicking a pay period on the Capacity Dashboard (cumulative chart dot, over/under bar, or a row of the pay period table)
  no longer opens Payroll Processing / the pay sheet. It shows a small popover next to the click (`capPPAsk`, `#cap-ppask`; Esc / click
  outside / "Not now" closes; positions divide by the body zoom) asking to go to the **Pay Period Snapshot**; "View snapshot →"
  (`capPPGo`) opens that person's snapshot on that pay period (`paySnapGo(sid,start,end)`) with `PSNAP.fromCap` set → a teal
  "← Back to the Capacity Dashboard" bar at the top of the snapshot; back (`paySnapToCapacity`) restores the chart view (`CAPV.view`).
  The snapshot's dashboard button now reads "← My/Their Capacity Dashboard". `showPage` clears `PSNAP.fromCap` when leaving the snapshot.
  `prOpenSheetForPP` is no longer called from the dashboard (kept).
- Nov 22 (later): "Hours by service type" card removed from the Capacity Dashboard detail (Sessions & clients tab = pie + sessions-by-
  heading only; the `breakdown` const in capDrillHTML is now unused). Details tabs are highlighted: "Details · Pick a tab to see more"
  header + a light-navy tab bar of four equal buttons, active = navy (`.cdx-dhead`, `.cdx-tabs`, `.cdx-tab`; 2×2 under 760px).
- Nov 22 (later): **Year-to-date chart restyled to the approved mockup** (same builder in `capDrillHTML`, same hover/click): 1000×400,
  legend on top (actual · goal pace · quarter goal vs actual · 📌 note), month names + light vertical month lines (no y-axis, no quarter
  bands, no PP numbers), green/status-colour actual line (4px, per-period dots hidden until hovered), dashed goal pace, navy dots on
  finished quarters' goals with "Q1 goal N" and a status dot "Actual N (x%)" (higher label up-left, lower down-right), "Year-end goal N",
  "Now N · goal G" at the last closed pay period, shaded "on leave" bands from `_leaves`, and 📌 pins at graph-note dates
  (`capPinsPaint`, layer `.cdx-pins`, svg data-padl/plotw/piny). maxY = max(annual, ytd) × 1.12.
- Details tabs are now five: Sessions & clients · No-shows · Notes (note completion: signed after 24 hrs and avg days to sign vs practice,
  `#cdx-nc`, filled by `capNsPane`) · How your goal is figured · Pay period table.
- Nov 22 (later): Graph notes from the chart — "📌 Add a note to this graph" button in the chart's legend row and "📌 Add a note for this
  pay period" in the pay-period popover (`capNoteJump(iso)` scrolls to the notes form, pre-fills the date, focuses the text; people who
  can't write notes get a toast). Chart colour now follows the attainment score (same as the ring). Year-end label moves clear of the
  Now dot. Preview build: Sample Therapist has a sample leave (PP 18–20, no hours) and three sample graph notes.
- Nov 22 (later): Clicking a 📌 pin on the year-to-date chart opens the note in a popover next to the pin (`capPinOpen`, reuses
  `#cap-ppask` and its close handlers; date, text, author, who sees it; "Remove note" for the author / Super Admins). Pins are keyed in
  `CAPV.pins` by `capPinsPaint`; their click stops propagation so it doesn't open the pay-period popover.
- Nov 22 (later): **No-shows and Notes tabs redesigned** (Michael: the sentence + tile layout was hard to read). Each tab = two cards
  (`.cdx-kg`/`.cdx-kc`): No-shows → "No-show rate" (verdict chip `capVerdict` — Better than / About / Higher than average, lower is
  better; big number + "N no-shows out of M appointments"; comparison bars You / site / practice via `capKBars`) and "When a client
  no-shows" (one split bar charged 11111 teal / not charged 11112 orange with a practice-% marker, then two labelled rows: paid 1 FFS hour /
  not paid). Notes → "Notes signed more than 24 hours after the session" and "Average time to sign a note", same card pattern.
- Nov 22 (later): No-shows charged card now reads as the person's own data: "When your clients no-show" with a chip (About the same as the
  practice / You charge more / less often), two labelled split bars — **You** (bold, with %) and **Practice** (lighter) — via
  `capSplitRow`, and rows "N of your M no-shows were charged / not charged". First card titled "Your no-show rate".
- Nov 22 (later): No-shows tab gets a full-width card **"Your clinical hours: in person vs virtual"** (`capDelCard`): one split bar +
  hours and % in person / virtual / not marked. Each statement line's clinical credit is tallied by delivery (`capLineDel`): the Service
  Code Workbook's `delivery` (now included in the staff-readable kv app_code_guide by `ppuPublishGuide`; `PPU_SEED` as fallback,
  `capDelGuide` caches the map), else the code/description (GV… / "virtual" = virtual, G… / "in person" = in person), else "not marked".
  Re-saving Payroll Settings republishes the guide with delivery.
- Nov 22 (later): the in person vs virtual card moved to the **Sessions & clients** tab (under the pie card; `capSessPane` appends
  `capDelCard(t)`); the No-shows tab is back to its two cards.

## Nov 23 2026 — First Client Day in the Change capacity window
- Confirmed: the capacity goal starts on the **First Client Day** (`First Office Date`) and the 90-day new-hire ramp counts from it
  (`capRampStartRaw` → `capHireDate` → `capTimeline.hire` → `capDayGoal` = 0 before it); the Date of Hire is used only when First
  Client Day is blank.
- Change capacity dialog (`capDlgBody`) has a **First Client Day** date field (+ "Clear (use hire date)"). `capDlgFcd` re-renders the
  dialog with it applied (`CAPDLG.fcd`, `capDlgView`), keeping typed values; the effect box shows the new ramp window and goal to date /
  year goal before → after. It can be saved on its own (no capacity change needed) or together with a capacity change (`capDlgSave`).
  Blocked if an existing capacity change would land inside the new ramp (`capFcdConflict`). An open Employee File edit form is updated
  (`capEfSyncAfterDlg` sets `ef-office`). Header line now reads "hired … · first client day … · new-hire ramp …".

## Nov 23 2026 — Clinical Hours & Attainment Tracking + practice clinical-hours goal ⚠ rules
- Insights & Reports tab renamed **🎯 Clinical Hours & Attainment Tracking** (tab key still `hours`). Its first card is
  **Clinical hours by pay period** (`hrgChartHtml`, practice-wide; hidden when a site is focused): one bar per pay period = the
  practice's credited clinical hours (sum of `capActualPeriods` over all staff — same numbers as the Capacity Dashboards; open
  uploaded periods drawn dashed "not closed yet"), dashed orange goal line, green = met. Click a bar (`HRG.sel`) → that pay period's
  total vs goal and a table by session category (actual from kv app_practice_stats[ppId].byHead clin, closed periods only; heading →
  category `hrgHeadCat`: group → Groups, couples/family → Couples/family, intake/CANS/collateral/screening → Intake & other, else
  Individual) vs each category goal.
- Goal: kv **app_clinical_goal** = {years:{YYYY:{cats:{ind,cpl,grp,oth}, at, by}}}; pay-period goal = sum of categories (default
  1,500 / 200 / 150 / 150 = 2,000; `HRG_DEFAULT`). Edited in Homebase Control Panel → Insights & goals → **🎯 Clinical hours goal**
  (`hrgRender`, `hrgSave`; Insights & Reports = Manage, or Admins in the old roles). firestore.rules kvArea maps app_clinical_goal → 'rc'.

## Nov 23 2026 — Intake Birdseye → Intake Client; catch-up need + spots beside names
- Page renamed **Intake Client** everywhere it shows (page id still `intake-finder`, code `if*`/`ifb*`, permission area `birds`).
- Beside every clinician's name (`ifName` → `ifAtt`): instead of attainment %, the **extra clinical hrs/week needed to get back on
  track** (Capacity Dashboard `deficitPerWeek`, next 90 days; "on track" when not behind, "no hours yet" without data) + the **spots
  they're requesting** (`ifSpotsTag`; "not taking" when their request isn't open). ✓ = asking for enough (spots ≥ ceil(hrs/wk),
  assuming 1 new weekly client ≈ 1 clinical hr/week), ⚠ red = not enough / behind and not taking. Toolbar key explains it; table
  headers read "Clinician · needs / spots". Cache `IF_ATT[sid]` = {need}.

## Nov 23 2026 — Practice-wide Capacity Dashboard (Insights & Reports → Clinical Hours & Attainment Tracking)
- Second card on the tab (after "Clinical hours by pay period"; both hidden while a site is focused in the attainment section below):
  **Capacity dashboard · Entire practice / <site>** (`capPracHtml`) with site chips (`CAPP.site`). It is the clinician dashboard
  (`capDrillHTML`) run on a synthetic record `{_id:'__prac:<site>', _prac:true, _members}` built by `capPracBuild(site)`:
  - every clinician in view (`capClinicians()`, filtered by Team) → their `capCompute` numbers are summed (ytd, expected, annual,
    weekly, deficit, catch-up, quarter benchmarks); attainment recomputed from the sums; `c.n` / `c.nBehind`.
  - hours per pay period = sum of `capActualPeriods` → `CAP_SYN[id]`; goal tables = sum of each person's `capGoalTables` adj/raw →
    `CAP_SYN_GOAL[id]`. `capActualPeriods`, `capGoalTables`, `capPeriodRows` and the chart builder read these first. They are
    in-memory only — never written to CLINICAL_HOURS_DATA or storage.
  - details data: `capPracVLoad` fetches each member's pay statements (`capVFetch`, split out of `capVLoad`; 6 at a time, cached in
    `CAPV.raw`) and adds them up; site / practice comparisons from kv app_practice_stats (`bySite`). If statements can't be read
    (not a Super Admin / no Pay Period Snapshot "all"), the whole-practice view falls back to app_practice_stats (`capPracFromStats`:
    no 60/45-min split, no in person / virtual).
  - wording via `capWho(sid)` ("Practice" / "<site>" instead of "You / your"); hours-to-add card rewritten for the practice; "How the goal
    is figured" = `capPracGoalHtml` (sum of N clinicians' goals + table of each clinician, lowest attainment first, click → their dashboard);
    no graph notes; pay-period clicks do nothing (`capPPAsk` ignores `__prac` ids). `CAPV.S` / `CAPV.C` hold the synthetic record for
    `capAltChart`.
- Nov 23 (later): **One graph for the practice dashboard.** The separate "Clinical hours by pay period" card is folded into the practice
  dashboard's chart; the site chips are now a **Site** dropdown on the graph (`CAPP.site`). Practice views (`CAPP.view`, default
  `goalpp`; the clinician dashboard keeps `CAPV.view`; `capCurView()`): Clinical hours each pay period vs goal (practice: the 2,000-hr
  goal graph `hrgChartHtml(true)` with the category breakdown on click; a site: bars vs that pay period's summed clinicians' goal) ·
  Year to date · Over / under by pay period · **By team** (`capAltChartPrac('team')`: attainment per site, 100% line, practice tick,
  click = filter) · No-shows · Groups · Session types · **In person vs virtual** (also added to the clinician dashboard; stacked
  per pay period from statement `dl`). Titles in `CAP_VIEW_TITLES`. `capDrillHTML` removes any other `.cdx` in the page first (the
  practice and clinician dashboards share element ids).
- Nov 23 (later): **By team** is now a line graph (`capAltChartPrac('team')`): one line per site = cumulative attainment (summed
  `capActualPeriods` ÷ summed `capGoalTables().adj` at each pay-period end) through the last pay period with hours, dotted black =
  entire practice, dashed = 100%, end labels, hover per point; site buttons above it filter (selected site bold, others faded).
- Intakes: each statement line that's an intake (`capIsIntake`: "Intake" heading or 90791; individual-kind only) is counted by
  delivery in `pp[i].int` {p,v,u} (`capVFetch`; merged for the practice; app_practice_stats fallback = "not marked").
  **Session types** view now shows individual (minus intakes) · couples/family · groups · intakes in person · intakes virtual.
  New view **All sessions & intakes** (`sessint`, both dashboards): sessions bar with the intake share in orange, total on top,
  tooltip with intakes in person / virtual, and a year line (sessions · intakes · in person · virtual).
- Nov 23 (later): Every graph axis that shows pay-period labels also shows the month under them (`capPPAxisLab(x,y,i,size)`:
  "PP7" + "Mar 30" = the pay period's start date) — practice goal graph, a site's goal graph and the by-team line graph.
  Rule going forward: PP labels on a graph always carry the month.
- Nov 23 (later): **Session types** shows intakes as one segment ("intakes", total) — the in person / virtual split lives in its own view.
  The "All sessions & intakes" view is now **Intakes** (`sessint`): intakes only per pay period, stacked in person / virtual (/ not
  marked), count on top of each bar, year line "N intakes — X in person · Y virtual".
- Nov 23 (later): In person vs virtual (graph view + Sessions & clients card) and the Intakes view show **only in person and virtual** —
  no "not marked" bucket. Hours from service codes whose workbook Delivery is "Not specified" are left out of those two views (today:
  COLLCONT EXT, COLLCONT FAM (0.25 hrs each) and Medicare In Kind (1 hr); pro bono/in-kind, no-shows and supervision have 0 clinical
  hrs). Setting Delivery on those codes in Payroll Settings brings them in. Valant codes missing from the workbook are already flagged
  in Payroll Processing.
- Nov 23 (later): practice graph views renamed/added — **Attainment by site** (was "By team", `team`) and new **Clinical hours by site**
  (`teamhrs`): same line-chart engine (`capAltChartPrac`, `HRS` flag) with one line per site of credited clinical hours each pay
  period (sum of members' `capActualPeriods().per`), hours axis, end labels "Northampton 154 hrs", site buttons highlight + filter.
- Nov 23 (later): Session types legend reads "intakes (90791)"; an intake is now ONLY a 90791 code (`capIsIntake` checks the code, not
  the heading) — intakes have nothing to do with in person / virtual in that view.
- Sites on the practice dashboard (Site dropdown, Attainment by site, Clinical hours by site) = every **open location** in Homebase
  Control Panel → Locations (`capSiteList` = `locOpenCodes()` in Locations order, plus any clinician Team that isn't a location). A site
  with no clinicians (e.g. RSTI today) still shows ("RSTI Team · 0 clinicians"; no line until it has clinicians with hours). Line
  colours are brand only (navy, teal, orange, aqua, dark teal, dark orange).

## Nov 23 2026 — Supervision rows (SUP PAID / SUP UNPAID) in Payroll Processing
- In Valant the supervisee is booked as the "client". On upload (`ppuParseUpload`) a row whose code starts SUP or whose client name says
  "supervision" gets `supTxt` and `supSid` = the staff member matched from the client name (`ppuSupMatch`: drops the "(code)", the words
  supervision/sup and dashes, flips "Last, First", then `ppuMatchStaff`). Only the staff id is kept — never the name.
- Engine (`ppuCompute`): for SUP PAID / SUP UNPAID rows the **provider (supervisor)** gets credit only — `E.supProv`
  {n, paid, unpaid, mins (appointment length, 60 if no end time), intMins} — and is paid for it ONLY when they're an **Interim Hourly
  Supervisor and not salaried** (`ppuSupIsInterim`: role + Employee Category not SAL) → `intMins`, paid like interim supervision
  (Paychex "Paid supervision" interim hours, 1.25× FFS). The **therapist who received it** (row correction `supSid` → remembered client-code
  link `PPU.supLinks[cc]` → row link `row:<pp>:<key>` → name match) gets SUP PAID's 1 FFS hr (`E.sup`, paid) or a SUP UNPAID count (`E.supU`).
  No receiver → blocking "Supervision row not linked" until payroll picks one in step ② ("Supervision rows", `ppuSupSelect`/`ppuSupLink`,
  saved to payrollConfig `ppuSupLinks` {map:{clientCode|row:… : staffId}}). A non-SUP code whose client name says supervision → warning.
- Statement summary gains `supProv`; Pay Period Snapshot shows a **"🧑‍🏫 Supervision you provided"** band to everyone (incl. staff who don't
  see $): hours provided, SUP PAID / UNPAID sessions, and interim pay when it applies. The old tiles now read "Supervision you received — Paid / Unpaid".
- Closed pay periods are unchanged (they paid SUP PAID to the provider); new rule applies to periods closed from now on. Rows uploaded
  before this change have no name match — link them once by client code in step ② (or re-upload).
- Nov 23 (later): Supervision **received** is tracked too — `E.supRecv` {n, paid, unpaid, mins, paidMins, unpaidMins} on the therapist
  (statement summary `supRecv`) and the snapshot shows a **"🎓 Supervision you received"** band to everyone (Psych II: SUP PAID hours,
  paid at their FFS rate; Psych I: SUP UNPAID hours, tracked). Valant format confirmed by Michael: code SUP PAID / SUP UNPAID, client =
  the employee, provider = the supervisor.
- Fixing closed pay periods: link each supervision client code once (step ② of any period — links are by client code, so they carry to every
  period), then Payroll Settings → ↻ Re-close pay periods. Periods with an unlinked supervision code stay open and are listed. Re-closing
  makes new snapshot/statement versions; money already sent through Paychex isn't changed — adjust those by hand.
- flows test fixture (/tmp/claude-0/test_valant.csv) now gives its SUP rows a client ("Supervision - Sample Clinician A (SUPA01)").

## Nov 23 2026 — Payroll Processing → ✍️ Manual payroll adjustments ⚠ rules
- The Meeting & Admin Time tab no longer has a hand-entry form (review / approve / CSV import only; `ppuMtgFormHtml` unused). All hand
  entries go in the new **Manual payroll adjustments** tab (`PPU.view='adj'`, `padjHtml`; Michael picked option A: sub-tabs + "You're
  adding" card). Kinds (`PADJ.kind`): 👪 Group session (group from the Group control panel or Other, date, attendees, in person/virtual
  90853 → pay attendees × groupRate, capacity attendees × groupClinPer) · 🕒 Admin time & meetings (any non-group meeting type → its
  rate: $25/hr, FFS, interim) · ✏️ Custom (how it's paid: hours × FFS rate / × admin $25 / × interim rate / × $ hourly / flat $ / not
  paid; Paychex category by pay type (FFS hours, Groups, Paid supervision, Admin, Bonus $, Groups $, Professional / Expense
  reimbursement); capacity: none / clinical hours / group credit + hours). Every entry: employee, "what is this for" (required),
  **belongs to pay period** (this or an earlier one this year), optional note shown on the snapshot. Saved approved, with by/at, audited.
- Stored on the paying period doc: `p.adj=[{id,kind,sid,belongs,reason,note,by,at,group|mtg|custom}]`. `ppuCompute` applies them for the
  period being processed (pay: grpHeadC/grpHeadN, mtg items/flat/ffs/interim mins, `adjFfs`, `adjGrpFfs`, `sup`, `adjBonusC`,
  `adjAdminC`, `adjGrpC`, `adjProfC`, `adjExpC` → Paychex rows; `E.adjItems` → statement summary `adjItems` → snapshot band
  "✍️ Payroll adjustments", $ hidden for payHideMoney staff).
- Capacity: an adjustment that belongs to THIS period adds to E.clin (written at close as usual). One that belongs to an EARLIER period
  goes to kv **app_clinical_adj(_YYYY)** {byId:{sid:[26]}, grp:{sid:[26]}} — rebuilt from scratch from every period's `adj`
  (`capAdjRebuild`, idempotent) on add/remove; loaded with the hours (`capAdjLoad`) and added in `capActualPeriods` / `capRealHours`
  (group part to the group share). firestore.rules kvArea maps app_clinical_adj → 'ppu'. **Rules deploy needed.**
- Assumption (unanswered): no second approval — payroll-entered adjustments are approved like other payroll entries.

## Nov 23 2026 — Roles & permissions templates in the Employee File
- Employee File → ⚙ Admin actions → **Access · Roles & permissions** (`pfPermHtml`): the person's templates as chips (Everyone / SLT /
  Super Admin marked "auto"), fine-tuned-area count, **Change permissions…** (`pfPermOpen` dialog: every template from Roles &
  permissions as a checkbox, auto ones locked, 🔒 templates only for Super Admin editors, "suggested from their title" via `pv2Suggest`;
  `pfPermSave` writes `PV2.d.ppl[sid].tpl` and saves with `pv2Save` + change-log entry "(from their Employee File)", which also republishes
  userPerms), **Fine-tune in Roles & permissions** (opens People with that person) and See Homebase as this person.
- Shown to Roles & permissions = View (manage to change) when the new permissions are on, and to Admins when they're off (with a note that
  they take effect when switched on). The old access-level dropdown stays below as **Sign-in level** (Super Admins only).
- Blocked while Roles & permissions has unsaved staged changes (save/discard there first).

## Nov 24 2026 — Roster search fix
- `renderRoster` search was a raw substring of every value joined together: a name stored with a non-breaking or double space (common
  from spreadsheet imports) never matched what people type, and a supervisor was buried under every supervisee whose "Supervisor" field
  holds their name. Now (`rosterNorm`, `rosterNameText`, `rosterHay`): text is normalised (case, accents, non-breaking/double spaces,
  punctuation), every typed word must appear (any order), legal/preferred/display names are searched, phone digits match without
  formatting, the old raw match still works as a fallback, and people whose NAME matches are listed first.

## Clinical profile questions editor (Nov 24 2026, c87)
- **Homebase Control Panel → Intake → 🗂 Clinical profile questions** (`HBM.sec='ipq'`, `ipcRender`). Edits every list on the
  Clinical Profile for Intake — ages, preferred client types, modalities (groups), client identities, life circumstances (groups),
  diagnostic realms, therapist identities (groups) — plus **Wording & scales** (section titles, help text, scale labels/descriptions).
- Who can edit (`ipcCanEdit`): new permissions = Manage on Clinical Profile for Intake (`ip`) or Intake Client (`birds`), or Super Admin;
  old roles = Admins. Rules: kvArea `app_ip_config` → `ip`, plus `pvLv('birds') >= 2`.
- Stored in kv **`app_ip_config`** = `{v, lists:{ages,prefTypes,mods:[[g,[..]]],cid,circ:[[g,[..]]],dx:[[realm,[..]]],idents:[[g,[..]]]},
  txt:{key}, scale, idScale, renames:{sec:{old:new}}, retired:{sec:[..]}, added:{name:{at,sec}}, at, by}`. Missing parts fall back to
  the built-in `IP_*` lists (snapshotted once in `ipcDefaults`). `ipcLoad()` runs in `ipLoad`, `ifLoad` and `loadHomeIpAlert`;
  `ipcApply` reassigns IP_AGES, IP_PREF_TYPES, IP_MOD_GROUPS/IP_MODALITIES, IP_DX, IP_CLIENT_IDS (= IP_NO_DECLINE), IP_CIRC_GROUPS,
  IP_POPS (circ items + identities not in a realm), IP_IDENTS, IP_LEVELS/IP_LV_DESC/IP_ID_LEVELS, IP_RENAMED, IP_RETIRED and IF_CLIENTS.
- **Renames carry answers over** and are per section (renaming "Couples" in ages doesn't touch preferred types). Marks use IP_RENAMED;
  arrays (ages, prefTypes, modalities, modCert, ident.list) use `ipcNormMore` (called from `ipNormMarks`), which also moves an
  answer between `pop` and `dx` when an item lives in the other place now. Deleting an item retires it for that section (answers dropped).
  Names are cleaned on save (`'` → `’`, no `\ < >`). Validation: no blanks/duplicates; an item can't be in both circ and dx, or cid and circ.
- **New items** (`added`) → `ipcNewFor(p)`: items added after the clinician's `ipcSeen` (or `firstAt`, set on their first save).
  Shown as a 🆕 row in Needs your attention (`loadHomeIpAlert`), an orange banner + NEW tags on their profile (`ipcNewBanner`,
  `ipNewTag`, "✓ I’ve reviewed these" → `ipcReviewed` sets `ipcSeen`), a "Partly out of date" warning on Intake Client cards and a
  "Partly out of date" table under Profiles to update (`ifNewRevHtml`).
- **Intake Client**: search covers every list incl. preferred client types (`ifConcernKind` → "pref", boost only); new
  "Browse every profile item" expander under Needs help with (`ifBrowseHtml`, `ifBrowseTog`); "Who" choices follow the ages list.

## Announcements page as a blog + read marks (Nov 30 2026, c88 — option A)
- **Announcements page** (`renderAnnouncements` → `annPaint`, state `ANN`): one-column blog feed with date stamps, type tag,
  NEW (unread and ≤ `NEWS_NEW_DAYS`=14 days), 📌 Pinned, link and attachments, and **Mark as read / ✓ Read** per post.
  Tabs **Latest** (published in the last `NEWS_LATEST_DAYS`=60 days; pinned posts stay until their take-down date) and
  **🗄 Archive** (older or past `until`, grouped by month). Filters: keyword (title, body, type, author, file names), From/To date,
  type, Unread only, Clear. "Mark all as read". `annOpen(id)` opens the page scrolled to one post.
  The take-down date no longer hides a post — it moves it to the Archive. Scheduled (future-dated) posts stay hidden.
- **My Homebase card** renamed "Latest Practice News and Updates" → **📣 Announcements** + "N unread" pill + the page's subtitle;
  rows show an unread dot, type, Mark as read; clicking a row opens that post (`homeNewsHtml`, `homeLoadNews`, `newsRepaint`).
- **Read marks**: Firestore `newsReads/{staffId}` = `{sid, ids:{postId:ISO}, at}` (`window.newsReadStore` mine/set/all;
  `NREAD`, `newsReadLoad`, `newsMark`, `newsMarkAll`). Rules: own doc read/write; Admins and News Manage (`pvLv('news')>=2`) read all.
- **Control Panel → News & announcements**: each live/archived post shows **📖 X of Y read** (active staff) → `newsReadsShow` lists
  who has / hasn't read it. Status "Expired" is now "Archived".
- **Post types** are editable there (🏷 Post types: rename, reorder, add, delete → kv `app_news_types` {items:[{id,l}]}, kvArea `news`).
  Ids stay fixed, so renaming keeps posts; deleting leaves posts untyped. Defaults: Good News Monday, Practice update, Benefits & HR,
  Training & CEU, Events. The post editor has a Type select (`n.type`).
- Preview: `newsReadStore` is an in-memory mock in the preview tail; sample posts carry types plus archived/scheduled examples.
- Tooling note: the cloud container was reset; the preview is now patched alongside index.html (same replacements) from the last
  preview, and the sweep (`flows.js` + fixtures) is kept in `/mnt/user-data/outputs/tools/`.

## Pop-ups keep what you typed (Nov 30 2026, c89)
- Known issue: one click on the dim backdrop closed any pop-up (news post, handbook/sign-off document, event…) and lost the typing.
- Fix is global (IIFE just above `hbmModal`): capture-phase `input`/`change` listeners mark the pop-up's box `data-hb-dirty`
  once anything is typed/changed (search boxes excluded); a capture-phase `click` on a backdrop (`.modal-overlay` or a full-screen
  fixed overlay) whose box is dirty is swallowed — the box shakes and a toast says to use Save or Cancel. Untouched pop-ups still
  close on an outside click. Cancel / × / Save work as before. New pop-ups get this automatically.

## Clinical How-To Manual = video / tutorial / file library (Nov 30 2026, c90)
- Handbook & Manuals → 🧭 Clinical How-To Manual (`LIB_CAT='chowto'`) now renders `htRender`/`htPaint` instead of "Coming soon".
  No signatures. Staff: search (title, description, category, site, file name), category chips with counts, ⭐ New-hire essentials
  filter, cards grouped by category (▶ video for YouTube/Vimeo/Loom/Wistia or video files, 🔗 link, 📄 file), NEW for 14 days.
  Click opens the link in a new tab, or the file via `fileStore.url`.
- Managers (`htCan` = `polSA()` — Manage on Documents & sign-offs): + Add a link or file (`htEdit`/`htSave`: title, link or file
  upload ≤20 MB, category or "＋ New category…", description, ⭐ New-hire essential), ✏ Edit & arrange (Edit, ↑↓ order within
  a category, Delete), 🏷 Categories (`htCats`: rename / reorder / add / delete; ids fixed so renames keep items; deleted → "Other").
- Data: kv `app_howto` = `{items:[{id,title,desc,kind,url,file:{path,name,size,type},cat,starter,order,at,by,updatedAt}], cats:[{id,l}]}`
  (kvArea `hbm`). Files in Storage `refLibrary/ht_…/` (existing rule: Admin/Super Admin role uploads, everyone reads).
- Any older policy-style docs filed under How-To still show at the bottom under "Documents".

## Wording: Notifications + Announcements (Nov 30 2026, c91)
- "Practice notifications" is now **Notifications** everywhere people see it (Control Panel section + heading, buttons, empty state,
  edit/delete dialogs, the "Notification" line in Needs your attention, the permission area name/descriptions, the tour).
- "News & announcements" / "Latest Practice News…" is now **Announcements** (Control Panel section + heading, "Manage announcements →",
  permission area, Manage Homebase content description). Internal keys are unchanged (`alerts`, `news`, `pnot`, kv `app_news`, `app_practice_alerts`).

## Employee record edit = layout B · Roles & job titles in Control Panel · Org Chart (Nov 30 2026, c92)
- **Edit form** (`buildRosterEditForm`, roster edit only): same fields, ids, options and save logic as before — only the layout changed.
  Three tabs (`efbTab`: 👤 Contact & personal · 💼 Job & capacity · 🏥 License & credentialing) with missing counts; each section is a
  card with a bold teal-edged header and label-beside-field rows (Job and Credentialing use two columns; Capacity is full width so
  "📈 Change…" and the capacity history fit). "Find a field" (`efbFind`) jumps to the tab and highlights; "Missing only"
  (`efbMissOnly`) hides filled rows/cards. Leave / return / offboarding blocks still appear under Status (capEfSync), Title is
  still the job-title list (jobTitleOptions) and Roles the role checkboxes. Non-clinical: the License tab + Capacity card are hidden
  until "Show clinical fields". Job card header links to the role/title lists.
- **Control Panel → People & access → 🏷 Roles & job titles** (`HBM.sec='rt'`, `rtHtml`): the existing roles/titles editor (add,
  rename, delete, moves people) now has its own section (old roles: hbmCanRoles; new: Manage on Roles & permissions or Super Admin).
  Roles Homebase logic depends on (RT_LOCKED) stay locked.
- **Org Chart** (nav My Homebase → 🌳 Org Chart, page `org`, `orgRender`; no data stored, built from STAFF): opens on your team
  (`orgSelDefault`), chips add teams / Leadership & operations / Everyone (others collapsed). Tree: Advance Psychotherapy (Senior
  leadership bubbles) → Clinical teams → site → CTM/CPM → clinical supervisors → supervisees (Supervisor field; Reports To as fallback)
  · Business operations → departments by title keywords (`orgDept`). Collapsible nodes, leaf groups >3 as bubble clusters, Expand
  all / Collapse, zoom, drag to pan, Find a person (`orgFocus`), contact card (`orgCardHtml`: pronouns, title, team, supervisor,
  reports to, supervises, APP email, Google Voice). SLT detection: `orgIsSLT` (Senior Leadership role or exec titles).
- **My Homebase → Your Site & Emergency**: "Your team · N people" avatar stack under the team leads + clickable team pill → `orgOpenMine()`.
- Preview: extra sample leadership / operations staff and supervisees in `__mkSample`.

## Employee File view + "Update my information" in the same layout B (Nov 30 2026, c93)
- **Demographic & Employment tab** (`pfDemoHtml`): two sub-tabs (`pfbTabs`/`pfbTab`, scoped to `.pfb`): 👤 Contact & personal (Contact,
  Personal, Emergency contact cards) · 💼 Job & capacity (Job two-column, Capacity full width). Cards via `pfbCard` reuse the edit form's
  `.efb-card/.efb-ch` look; rows are the same `pfF`/`pfM` rows (label beside value, "Missing" in red for admins) with missing counts on
  the card and tab. Same fields and privacy rules as before (DOB/address/emergency only for self + HR).
- **Credentialing tab**: License + Credentialing & payers cards (same fields as the old list; values now escaped); empty → a short note.
- **Update my information** (`selfEditOpen`): the same SELF_FIELDS in three cards (Personal · Personal contact · Emergency contact)
  with labels beside the fields; ids/data-k unchanged, so `selfEditSave` is untouched.

## HR Dashboard in Workforce Analysis · home address in parts · tighter Employee File (Nov 30 2026, c94)
- **Workforce Analysis** (Insights & Reports) now ends with a **People calendar** card = everything on the HR Dashboard: birthdays and APP
  anniversaries (this month + next, click a name → Employee File) and Raise eligibility (6 months ahead; Comp view / Super Admins only, same
  rule). `renderHrDashboard` was split: `hrDashHtml()` returns the content and is used by both (the HR Dashboard page is unchanged).
- **Home address in parts**: new private fields `Address Street`, `Address Unit`, `Address City`, `Address State` (2 letters, upper case),
  `Address Zip` (added to PRIVATE_FIELDS → staffPrivate, same as Address). `Address` is still saved as the one-line version (`addrApply` /
  `addrCompose`) so Paychex/onboarding/anything else reading it keeps working. Records that only have the old one-line Address are split on
  the fly (`addrParse`, handles "street, apt, city, ST zip", "… City ST zip", "Unit/Apt/#" inside the street) until someone saves them.
  Admin edit form (`addrInputsHtml(p,'ef-addr','data-key',…)`, applied in saveEdit after the field loop), Update my information
  (SELF_FIELDS type 'addr', `se-addr-*` with data-k, composed in selfEditSave) and the view (`addrViewHtml`: two compact rows with captions).
- **More compact**: smaller row padding / inputs / card headers in the edit form and the view; the Contact & personal tab flows its cards
  in two columns (CSS columns) so there are no empty gaps; emergency email is a normal row.

## Employee File = Option A side menu, view + edit (Dec 1 2026, c95)
- **View** (`renderRosterTabs`): the record tabs and the Contact & personal / Job & capacity sub-tabs are replaced by ONE menu down the left
  (`.pfa-lay/.pfa-nav/.pfa-i`): **Profile** (👤 Contact & personal · 💼 Job & capacity · 🪪 Credentialing [clinicians]) · **Records**
  (🎓 Training & CEU · 📂 Non-Private Docs) · **Restricted** (💵 Comp & Benes · 🔒 Private Docs) — each item only when the viewer could see
  that tab before (same permission checks). Missing counts on the two profile items; section title above the content (`.pfa-h`).
  `switchRosterTab('demo:p'|'demo:j'|k)`; `window.PF_SUB` = which half of `pfDemoHtml` shows (its own tab bar is hidden; supervisee panel
  and applicant data show under Job & capacity). Falls back to the old tab bar if anything throws.
- **Edit form** (`buildRosterEditForm`): the three section tabs are now the same left menu ("Edit record"; `.efa-lay/.efa-nav`), Find a field /
  Missing only above it; `efbTab`, `efbFind`, `efbMissOnly` unchanged.
- flows.js (tools copy): the Employee File flow now reads the menu items (`.pfa-nav .pfa-i .t`).

## Intake Client → Client Intake (Dec 1 2026, c96)
- Every user-facing "Intake Client" now reads **Client Intake** (nav item, page title, rail heading, help text, permission area name,
  Control Panel notes). Page id `intake-finder`, code `if*`/`ifb*` and permission key `birds` unchanged.
- Mockup for Openings by team (needs vs asking, status/leave flags): Claude outputs/openings-by-team-options.html (A clear columns · B lanes) — not built yet.

## Format options: Hybrid or Virtual Only (Dec 1 2026, c97)
- `CONFIG_DEFAULTS.formatOpts` = ['', 'Hybrid', 'Virtual Only']; `cfgApply` drops 'In-Person Only' from any saved app_config list.
  A record that still says In-Person Only keeps showing that value in its dropdown (nothing changed silently) until someone picks another.
- Offer letter "Work Format" no longer offers In-Person Only; applicant → staff conversion and the offer map an old "In-Person Only"
  preference to Hybrid. public/apply.html: "In person only" removed from Preferred Work Format.
- Mockup: Claude outputs/openings-by-team-A-versions.html (A1 Difference column · A2 split by availability with coverage meter) — not built yet.

## c98 — Client Intake → Openings by team redesign (Dec 1)
- `ifTeamsTab(rows)` rebuilt. New helpers (all try/catch): `ifCalc(r)` per clinician, `ifSum(list)`, `ifPctCls`, `ifTeamPick(team)`, `ifmCss()`; consts `IF_WK=13` (90 days), `IF_WHY` (reason colours).
- Per clinician: need = Capacity Dashboard catch-up hrs/week (IF_ATT via `ifAtt`) rounded UP; requested = spots when status 'open', else 0.
  SHORT = Σ max(0,need−req), EXTRA = Σ max(0,req−need) (per clinician, so EXTRA − SHORT = requested − needed).
  Won't be met (unmet) = nt (not taking / no profile / on leave now / Off Boarding while behind → all need) + few (need−req) + hrs (spots that can't be booked because open hrs < spots). NEED COVERED % = (need − unmet)/need.
  Traffic light: green req ≥ need (or need 0); amber ≥ 50%; red under 50% or on leave/leaving while behind.
- Layout: red headline (hrs/week + ×13 over 90 days, split by reason) → team matrix (Entire practice + each team; row click sets IF.team via `ifTeamPick`) → per-team tables (dot, name, flags, Status pill, Needs, Requested, Difference, Open hrs, Updated), red rows first. Clinicians not taking and on track are in the collapsed "Not taking, on track" list.
- Status pill: On leave until X (`staffLeaveNow`), Leaving · last day (Off Boarding + Term Date), New hire · ramping (`isRamping`); flag "Leave starts X" if a leave starts within 30 days.

## c99 — Openings by team: simple totals (Dec 1)
- User feedback: the per-clinician Short/Extra/"need covered %"/"won't be met by reason" math was confusing (a +10 Diff showed 46% covered). Replaced the headline + team matrix in `ifTeamsTab` with plain team totals:
  Diff = hrs requested − hrs needed; Need = ✓ Met when requested ≥ needed, else Not met; Hrs not met = max(0, needed − requested) per row, ×13 (`IF_WK`) for 90 days.
  Headline: Met (with +extra) or hrs/week not met + 90 days; "Teams not met" list; red/yellow/green clinician counts. Matrix last column = clinician light counts.
- Per-clinician lights/team tables (`ifCalc`) unchanged. `ifSum`/`IF_WHY` remain but are no longer used by the matrix.

## c100 — Openings by team: expandable teams · My Team → people's Capacity Dashboards (Dec 1)
- Openings by team: headline right side is now just "By team — Under · N teams X hrs/wk short / Over · N teams Y hrs/wk extra / Net = over − under" (team totals, so it always adds up to the practice Diff). Matrix lost the Clinicians column; rows expand/collapse (`IF_TOPEN`, `ifTeamOpen(k)`, '*' = all) to show that team's clinician table (`teamTable(k,xs)` inside `ifTeamsTab`). No clinician detail shows until a team is opened.
- My Team: every clinician on the page is clickable for everyone who can see My Team (`canCap=true`; the page is already scoped by `clScope`). `CL_MGR_IDS` = ids on the page; `clGoToCap(id)` sets `CAP_FROM_TEAM`; `renderCapacity` lets a pvSolo('cap') viewer open that person (`capMgrView`) with "← Back to My Team" (`clBackToTeam`). Pay Period Snapshot button hidden in that manager view for solo-cap viewers (no pay data).

## c101 — New Client Request: weekly vs every-other-week hours (Dec 2)
- New-client hours grid now has a second brush, "How often": Weekly / Every other week (`IP_FREQ`, `IP_PAINTF`). Every-other-week hours are stored beside `avail` with the same shape: `IP_DOC.freq = {day:{hour:"bw"}}` for the main grid, `extraSites[i].freq` for other sites (missing = weekly, so old requests read as all weekly). Helpers `ipFreqGet/ipFreqSet/ipBwCount`; cells get class `f-bw` (striped) and "½". Starting a drag on a cell marked the same type AND frequency erases; otherwise it repaints.
- Footer/extra-site counts add "· N every other week". Legend shows the striped swatch.
- Client Intake: `ifSlots` slots carry `bw`; `ifHrs` returns `bw`; `ifRuns` labels runs "· every other week". New `ifReqHrs(p)`: requested clinical hrs/week = weekly open hours filled first (1 hr each), then every-other-week hours (2 clients × ½ hr each), any extra clients counted as weekly. With no bw hours it equals the number of new clients (unchanged). `ifCalc` uses it for Requested; the team table shows "N clients" under Requested when they differ and "N every other wk" under Open hrs.
- Preview/test data now uses fictional names (Jordan Avery, Morgan Ellis, Riley Thompson, Casey Whitfield, Dana Okafor, Alex Rivera …) — keep using fictional names in previews and mockups from now on, never "Sample …".

## c102 — Offboarding workflow + "Your teammates" (Dec 2)
- My Homebase → Your Site & Emergency: "Your team" → "Your teammates"; the "+N" bubble no longer clips.
- Term date ⇄ Off Boarding both ways (edit form): "🚪 Add a term date (starts offboarding)" button (`efTermAdd`) flips status to Off Boarding and shows the dates; choosing Off Boarding requires a term date (existing). The dates block now stays visible while someone is Off Boarding so HR can edit them; clearing the term date, or changing the status away from Off Boarding (not to Terminated), asks and then cancels offboarding (dates cleared, checklist closed, status Active/chosen). Capacity Dashboard "Offboarding dates…" also sets Off Boarding / clearing sets Active.
- After the last day: `staffApplyTermPassed()` (end of loadPersistedData) sets Employee Status = Terminated in memory the day AFTER the Term Date (`_autoTermed`), so everything that filters on Terminated drops them; it's written on the next save of the record. Capacity goal still stops on the Term Date (unchanged); Workforce analysis/payroll keep using Term Date.
- Checklist per person: Firestore `offboarding/{sid}` {status open|done|cancelled, term, notice, started, by, tasks[{id,title,owner,when,days,note,done,doneBy,doneAt}]}; HR-only `offboardingPrivate/{sid}` {type, reason, rehire, exitDate, exitStatus, notes}. Module stores `window.offStore` / `window.offPrivStore`. Created by `offEnsureRun(s)` when someone moves to Off Boarding (HR's client); `offCloseRun(sid,status)`.
- Employee File → Records → "🚪 Offboarding" (`offShow`): HR (area 'onb' view) whenever there's a term date; the employee only while they're Off Boarding, and they see only "Employee" tasks (read-only — HR ticks them). Shows last day/notice/status/progress, Separation details (HR only), checklist with owner + due date (overdue in red), one-off tasks, "Complete termination" (status Terminated, run done) and "Cancel offboarding".
- HR Dashboard: "🚪 Offboarding in progress" card at the top (`offPaintHr`), click → file's Offboarding section.
- Control Panel → People & access → "🚪 Offboarding checklist" (`offTplRender`, kv `app_offboard_tpl`, area 'onb'): add/edit/delete/reorder standard tasks (who + days before/on/after the last day + note) and the separation reasons list. Defaults in `OFF_DEF`. Permission area 'onb' renamed "Onboarding, Offboarding & HR Dashboard".
- Rules: offboarding (read HR ≥ view or own; write HR manage), offboardingPrivate (read HR ≥ view, write manage), kvArea app_offboard_tpl → 'onb' with pvAll (practice-wide blob). Merged onto Will's Nov 26 rules.

## c103 — Group length in hours (Dec 2)
- Log a group I led: new "Group length (hours)" field (`#mtg-ghrs`, one decimal, 0.5–8, ±0.5 stepper, default 1.0). Saved as the entry's `mins` (hours × 60; older entries = 60). "Clients who attended" now whole numbers only. Right-hand card shows Length and Capacity credit = clients × .33 × hours (one decimal). Helpers `mtgGroupHrs`, `mtgGhrsStep`, `grpHrsOf(m)` (entry → hours, 1 decimal), `grpClinPer()`.
- Capacity credit everywhere = clients × clinical-hours-per-attendee × group hours: Payroll Processing (logged groups, workbook-rule groups, payroll adjustments — adjustment form has its own Group length field; `padjCapOf`), so the Capacity Dashboard, Pay Period Snapshot and reports follow. Report lines carry `hours` (RC_PACK + rcSig version 3 → caches rebuild); Projected Revenue still counts one 90853 unit per attendee per session.
- Per-participant group PAY is unchanged (clients × $rate, not × hours) — pending Michael's decision.
- app_code_guide settings now include groupClinPer so the logging form uses the Payroll Settings value.

## c104 — Client Intake: "Profile status" (Dec 2)
- "Profiles to update" tab is now "📋 Profile status" (`ifStatusTab(rows,stale)`): everyone (filtered by the team chips), with Show chips Everyone / Needs update / Up to date (`IF_STF`), New Client Request status, clinical profile steps (n/4, what's missing), last updated (stale = older than IP_STALE_DAYS or never set up, ⚠). Name opens their Clinical Profile. Badge = number needing update. New-questions list (`ifNewRevHtml`) still below.
- Access: Client Intake page now opens for anyone with Client Intake (birds) view OR Clinical Profile for Intake (ip) view beyond "own" (CTM/CPM site, Clinical Supervisor sup) — `pvPage('intake-finder')`; old-role system: supervisors. Those without birds see ONLY the Profile status tab, limited to people in their ip scope (`ifFullView`, `ifCanSee` → pvA('birds'|'ip','view',sid); old system: their supervisees). Team chips list only their teams.

## c105 — Insights & Reports → Homebase User Stats (Dec 3)
- Tracking (signed-in person only; no notice shown, per Michael): `usStart(sid)` from the auth handler, `usVisit(id)` in showPage, `usTick` every 15 s counts active time only while the tab is visible and there was input in the last 5 min (US_IDLE), `usFlush` every ~60 s / on hide / pagehide. Firestore `usage/{staffId}_{YYYY-MM-DD}` {sid,date,first,last,sessions,active,pages{id:secs},visits{id:n}} via `window.usageStore.bump` (merge + increment). Nothing inside pages is recorded. Employee File modal isn't tracked separately (time stays on the page underneath).
- Report: RC.tab 'ustats' (`usHtml`): range chips 7/30/90/365 days, team filter, KPIs (people who logged in of active staff, total time, average, sessions), daily active people chart, Top places (time, visits, people), people table (last login, days active, sessions, time, top places; sortable; click to expand every page) and "Haven't logged in" list, name search.
- Access: new permission area 'ustats' (Homebase User Stats; SLT template gets it via "everything"; Super Admins). Rules: usage read = Super Admin or pvLv('ustats') ≥ 1; each person creates/updates only their own day doc; Super Admin deletes. Retention 12 months: when a Super Admin opens the report, days older than a year are deleted (`usageStore.prune`, ≤450 per open).

## c106 — User Stats: simpler trend chart, change vs previous period, by team (Dec 3)
- Chart: one bar per day (7-day range), week (30/90, Mon-start, `usBuckets`) or month (12 months); value labelled on each bar, 3 gridlines, current bucket lighter ("so far"); hover = people + time. Full-width card.
- `usLoad` now fetches this period + the previous one; KPIs show ▲/▼ % vs the previous period (`usDelta`, `usAgg`). 12-month range shows "—" (only 12 months are kept, so there's no earlier year).
- New "By team" card: logged in / team size (%), time, per person, change in time vs previous period; click a team to filter the whole report (click again to clear).

## c107 — Valant Prospect Pool (Dec 3 2026) — DRAFT, open questions with Michael
- Client Intake → new rail tab "🧲 Valant Prospect Pool" (IF_TAB 'vpp'). Code: `VPP` state, `vppTab`, `vppDetail`, `vppFile` (CSV via `vppCsv`; .xlsx via SheetJS 0.18.5 lazy-loaded from cdnjs), `vppRow` (THE whitelist of saved fields), `vppSave`, `vppSetStage`, `vppFixCode`, `vppFilters`/`vppTopMatches`/`vppFind` (fills Match a client), `vppTerms` (Valant condition names → Homebase profile terms, alias table).
- Privacy: the browser turns names into the Valant code (last 3 + first 3, `vppCode`) and discards names, DOB (kept as age + age group), address (kept as state), phone, email, submitter, partner/child contact details, policy/group numbers and Valant Notes. Codes with spaces/hyphens/apostrophes, <3 letters or duplicates get `chk` → "⚠ check code"; Intake confirms/corrects (`codeFix`, `chkOk`), kept across uploads (merge writes).
- Store (module): `window.prospectStore{all,upsert,patch}` → Firestore `prospects/{CODE_yyyymmddHHMM}`; `prospects/_imports` = upload log (last 40). Rows missing from the latest upload → `gone:true` (hidden unless "Include prospects not in the latest upload").
- Homebase-only fields: `hb:{stage:new|offered|matched|closed,sid,by,at}`.
- Permission area 'vpp' (Client Intake group, unscoped). Intake template gets vpp:manage. pvPage('intake-finder') also allows vpp view. Legacy mode: Super Admin only.
- Rules: `match /prospects/{id}` read SA or pvLv('vpp')>=1; write SA or pvLv('vpp')>=2, size<60, refuses firstName/lastName/dob fields. After deploy a Super Admin must save Roles & permissions once so userPerms carries 'vpp'.
- c108 (Michael's answer): keep ONLY the Homebase-made code, gender, age and the fields that match the Clinical Profile (treatment types, format, offices, conditions, therapist gender/race/ethnicity/language prefs, named provider, group interest, intern-open, state) plus insurance, Valant status, request date and outreach count. Reason, relationship/custody and referral source were removed; the rules also refuse 'reason'/'notes'. Safety questions are stored together as ONE `safety:{harm,hosp,court}` object (Y/N/null) and shown as one "Safety screen" (`VPP_SAFE`, `vppSafe`, `vppSafeSum`: ⚠ Yes to n of 3 / ✓ No to all 3 / Not answered). Access (Michael): Super Admin, SLT and Intake only. SLT gets it through the slt template's ALL; every other template defaults to none.
- c108 FIX: vppRow called vppCode(last,first) — the code came out first3+last3. Now vppCode(first,last) → LAST3+FIRST3 (Valant's LASFIR, e.g. Sarah Flores → FLOSAR).
- The code is an EXPECTED ID only: Valant's own guide shows exceptions (e.g. lower-case name IDs, different IDs for colliding names). UI says "expected" until Intake types the real chart ID (vppFixCode keeps it as typed: letters/digits, any case, ≤20) → "✓ confirmed in Valant". The search is case-insensitive.
- Preview mock: fictional names run through the real reader (`VPP_MOCK_CSV`).

## c109 — Prospect/Therapist Matches + top tabs + simpler Prospect Pool (Dec 3 2026)
- Client Intake: the left rail is replaced by coloured block tabs across the top (`.ifb-tabs`, `--n` = tab count; colours: Matches navy, Valant Prospect Pool teal, Openings by team aqua, Openings calendar orange, Profile status slate). "↻ Refresh profiles" now sits under the tabs.
- "Match a client" → **Prospect/Therapist Matches** for vpp users (`vpmTab`): matching BY THERAPIST. Left: clinicians taking new clients, ordered by `VPM.sort` (VPM_SORTS: hours needed, spots, matching prospects, top match, fits the longest-waiting prospect, team, name). Right: the waiting prospects that fit them (`vpmFor`/`vpmScore`) with % match and ✓ fits / ~ partly / ✗ doesn't fit lines; under 60% and "can't be seen" are folded behind one link. Match → `vpmMatch` (stage matched + clinician) with Undo (`vpmUndo`). "Search clinicians manually →" shows the old `ifMatchTab` (`VPM.manual`). Users without vpp still get the old Match a client.
- % (VPM_W): client type 25 (not seeing the type = ruled out) · format & office 20 (1 day only = half) · concerns 30 split evenly (`vpmCred`: specialty/certified/high 1, experienced/uses/default ¾, affirming ½, low ¼, not listed 0, "prefers not to treat" = ruled out) · therapist preferences 15 only when Valant prefs map to profile identities (`vpmPrefTerms`) · room 10 (spots + needs hours = full, spots on track = ½). Out-of-state and safety-screen "yes" are shown as "~" notes without changing the %.
- Valant Prospect Pool = layout A (`vppListTab` + `vppPanel`): stage segments (To place / Reached out / Matched / Not moving forward), ID search, "More filters" dropdown (selects), Upload button; the list on the left and the selected prospect on the right with its top 3 clinicians by %. The old table `vppTab` was removed.
- Still to decide: tab style (I used coloured blocks); the manual clinician search redesign (gender/language profile questions not added yet).

## c110 — Match → verify & send → clinician answers in 48 h (Dec 3 2026)
- Flow (prospect `hb.stage`): new/offered → **matched** (Intake clicked Match; it's added to that clinician's "matched prospects" list in Prospect/Therapist Matches) → **sent** (Intake "Verify & send": `vpmSend` sets sentAt, sentBy, due = +48 h `VPM_HRS`) → the clinician answers in Client Intake → My prospects (`vpmMineTab`, `vpmRespond`): **accepted**, or declined → back to **new** with `hb.declined[{sid,at,why}]` (`VPM_DECL` reasons), so that clinician is no longer suggested for it ("Declined …" in can't-be-matched). Intake can "Remove" (matched) or "Take back" (sent) → `vpmUnmatch`. Overdue = sent and past due: flagged only, never auto-returned. Accepted items stay on the clinician's matched list for 30 days.
- Tabs by permission (renderIntakeFinder): **My prospects** (teal) for every clinician (and anyone else only if something was sent to them); Prospect/Therapist Matches + **Match queue** (`vpmQueueTab`: bird's-eye of every clinician's matched / sent / overdue / accepted / declined-in-14-days, search by clinician or ID, filter by status and team) + Valant Prospect Pool for vpp; Openings by team / calendar for birds; Profile status for birds or ip beyond own. pvPage('intake-finder') and legacy role access now return true for everyone; therapists only get My prospects.
- Clinician photos: `vpmAv` (avatarHtml) in the clinician list, the clinician header and the queue.
- My Homebase: `#home-prospalert` (first in Needs your attention), `loadHomeProspAlert`: "📨 New prospect to review: CODE · time left" for the clinician; "🧲 Prospect matches: n to verify & send · n overdue" for vpp managers.
- Nav: Client Intake moved under My Homebase → My Team.
- Store: `prospectStore.mine(sid)` = where hb.sid == sid and hb.stage in [sent, accepted]. Rules: clinicians read only their sent/accepted docs and may only change `hb`, only from sent → accepted/new.
- The `vppPanel` stage select is now limited to To match / Reached out / Not moving forward; "Match with" → vpmMatch. While matched/sent/accepted it shows the status with "Open in Matches →".

## c111 — Therapist Workflow (Dec 3 2026)
- "My prospects" is renamed **Therapist Workflow** (teal tab; the only Client Intake tab a plain therapist sees). Sub-tabs: In progress · First session booked · Sent back to Intake (`VPM_MT`).
- Steps per prospect (`vpmMineCard`, step pills `vpmSteps`):
  1. Take or decline within 48 h (`vpmTake` / `vpmDecline`). Declining needs a reason (`VPM_DECL` radio list); "Other" needs ≥ 8 characters (`vpmPick` / `vpmPickVal`).
  2. Contact the client within **72 business hours**, i.e. Mon–Fri clock hours with weekends skipped (`vpmBizAdd` / `vpmBizLeft`; `hb.contactDue` is set on take). "I contacted the client" logs the method (`VPM_HOW`); "Log another attempt" adds to `attempts`.
  3. "Confirmed with the client" (`vpmConfirmed`).
  4. Enter the first-session date (`vpmBookAsk`) → hard-stop dialog "This client will be added to your Client Tracking Dashboard" (`VPM_HS`, `vpmBook`) → stage booked, `hb.firstSession`, moves to the "First session booked" sub-tab.
  - "Not moving forward" (`vpmReturn`, `VPM_RET` reasons, required) → stage `returned` with `retWhy`; Intake gets "Back to waiting list" or "Close".
- Intake: `vpmStatus(p)` gives one status line for every stage (used in the matched lists and Match queue); queue filters cover contacting, returned, booked (30 days) and overdue (respond or contact).
- Alerts (`loadHomeProspAlert`): the therapist's next step for each prospect (review, contact with business hours left, follow up after 2 days, enter first session); for Intake, counts to send / overdue / returned.
- Rules: clinicians read their sent…returned docs; they may update only `hb`, only while it's in their hands (sent/accepted/contacted/confirmed), and only to accepted/new/contacted/confirmed/booked/returned.
- Client Tracking Dashboard does NOT exist yet. Booked clients (`hb.stage` booked + `firstSession`) are the data it will start from.

## c112 — Client Management Dashboard placeholder (Dec 3 2026)
- New page `client-mgmt` ("🗂️ Client Management", Clinical Corner, under Capacity Dashboard). `renderClientMgmt` shows a placeholder plus the viewer's booked clients (Therapist Workflow stage booked).
- HIDDEN: `HB_CMD_HIDDEN=true`, and `canSeePage('client-mgmt')` returns true only for Super Admins. Set it to false when the page is finalized.
- The "Client Tracking Dashboard" wording became "Client Management Dashboard" everywhere (the hard-stop dialog, the booked tab).
- Pending: pick a simpler Therapist Workflow layout (Claude outputs/therapist-pipeline-options.html: A board, B progress track rows, C pipeline counts + "Do this next").

## c113 — Therapist Workflow as a compact list (Dec 3 2026)
- Michael picked the to-do list idea, then sent a "compact list" screenshot (stage dropdown in each row, rows stay in place) as inspiration. `vpmMineTab` is now:
  - Pills: In progress · Booked · Sent back (`VPM_MT` todo/booked/closed), plus "n need you now" (`vpmTodo` rank < 6).
  - A table (`vpmListRows`, `.vpl`) with columns Client (ID + age/type; click → side panel), Stage (dot + select, `VPM_STG`, `vpmStageOpts`), Next (`vpmDueTxt`: answer by / reach out by / try again / enter date) and Notes (💬 count, new ones highlighted).
  - Rows are ordered by sentAt, so they stay in place.
- Changing the Stage select (`vpmStageTo`):
  - take → accepted
  - Decline… / Not moving forward… → side panel with the required reason
  - Waiting to hear back → logs a "tried to reach them" attempt
  - Reached — book → logs "reached" and opens the panel at the date
  - Booked… → panel date + time → hard stop → booked
  - Reach out → back to accepted
- Side panel (`vpmDrawer`, `.vpd`; also opened by Intake from the Match queue and the matched lists with mode 'i'):
  - "What happened?" one-tap outcomes (`VPM_OUT`: none/msg/sent/tried/reach → `hb.att[]`)
  - first-session date + time (`hb.firstSession`, `hb.firstTime`)
  - contact attempts list
  - notes thread with Intake (`hb.notes[{by:'t'|'i',name,at,t}]`, unread via `hb.seenT` / `hb.seenI`, `vpmUnread`)
  - client details and "Not moving forward"
- "Waiting to hear back" becomes "Try again" after 48 weekday hours with no new attempt. Home alerts reuse `vpmTodo`. Intake's alert also counts prospects with new clinician notes.
- Rules: clinicians may also keep stage 'sent' (to read or write notes before answering) as long as `hb.due` is unchanged.

## c114 — Therapist Workflow: 1st contact → 2nd contact → final contact → session booked (Dec 3 2026)
- Row stage keys come from the attempt count (`vpmTKey`): sent · c0 Not contacted yet · c1 1st contact made · c2 2nd contact made · c3 Final contact made · reached · booked · returned (`VPM_STG2`). hb.stage itself still moves accepted → contacted → confirmed → booked.
- The Stage select (`vpmStageOpts`) offers the next contact ("2nd contact…"), "Session booked…" and "Not moving forward…".
- Contact pop-up (`VPM_POP`, `vpmPopHtml`, `vpmPopSave`): how you reached out (`VPM_HOW2`), what happened (`VPM_RES`: no answer / left a message / spoke with them), optional note. It's saved as `hb.att[{n,at,how,out,note}]` AND posted to `hb.notes` ("2nd contact · Voicemail · Left a message — note", `log:1`). "Spoke with them" goes straight to the booking pop-up.
- Booking pop-up (`vpmPopBook`): date, time, format (in person / virtual), note → hard stop (`VPM_HS`) → `vpmBook` saves booked + firstSession/firstTime/firstFmt and posts "Session booked · …" to the notes.
- Due dates (`vpmDueTxt` / `vpmTodo`): 1st contact within 72 business hours of taking; each next contact 48 weekday hours after the previous one; after the final contact "No reply after 3 contacts — book or close". The side panel's "Next step" holds "Log Nth contact" / "Session booked"; its attempts list shows Nth · how · result · note.

## c115 — Therapist Workflow: take/decline first, then a contact tracker (Dec 3 2026)
- Michael found the in-row Stage dropdown wonky. `vpmMineTab` (In progress) now has two numbered parts:
  1. **New from Intake** (`vpmNewCards`): one card per sent referral with summary, safety screen, time left, Details, and big ✓ Take / Decline buttons.
  2. **Your clients** (`vpmListRows`, `.vpl2`): taken clients only, each with a 4-step tracker (`vpmTrack`: 1st contact · 2nd contact · Final contact · Session booked), the due line and ONE next-step button (`vpmNextBtn`: Log 1st / 2nd / final contact, Enter session), plus Notes.
- The dropdown and `vpmStageTo` are no longer used by the list (kept). "Not moving forward" lives in the side panel.

## c116 — Therapist Workflow board + nature symbols (Dec 3 2026)
- Michael picked Option B (nature) symbols and the 3-column board style (from therapist-workflow-simple-options.html). Therapist Workflow is now a board (`vpmBoardHtml`, `.vbd`/`.vbl`/`.vbc`) with four columns: **New from Intake** (cards with ✓ Take / Decline) · **Contact** (c0) · **Waiting to hear back** (c1–c3 + reached "Spoke with them — book the session") · **Booked** (last 30 days).
- Each card (`vpmCard`): symbol + name, ID, one status line, and a new-notes flag. Clicking a card opens the side panel, where the Next step buttons live. The pills now read Board · All booked · Sent back.
- "🌿 What the heck does this mean?!" pop-over (`vpmHelpHtml`, `VPM_HELP`) explains the symbols and the board.
- **Symbols** (`VPM_SYM`: 22 inline-SVG nature pictures; after those run out, colour variants like "Orange leaf"; `vpmSymInfo`, `vpmSymSvg`):
  - Stored as `hb.sym`, assigned when Intake sends the match (`vpmSend` → `vpmSymPick(sid)`: the lowest index not used by any other prospect in that clinician's lists — sent/accepted/contacted/confirmed/booked/returned), so a clinician never sees a symbol twice. Repeats across clinicians are fine, and they also show on Intake's side.
  - The clinician side (`vpmSymFill`, `VPM_SYMMAP`) keeps stored symbols and gives older items without one (or a clash) the lowest free index.
  - Shown on board cards, the side panel header, the contact/booking pop-ups and the Match queue (Intake).

## c117 — Symbols unboxed + unlabeled; "no PHI yet" reminders (Dec 3 2026)
- `vpmSymSvg` draws the picture only (no tile, viewBox 4 4 32 32, aria-label "Client symbol"). Names are no longer shown anywhere (board cards, side panel, queue). `vpmSymInfo().name` is kept for code only.
- Michael: **no personal health information in Homebase yet.** Reminders were added:
  - a page strip on the Valant Prospect Pool, Match queue, Prospect/Therapist Matches and Therapist Workflow tabs (`.vphi-strip`)
  - a line in the notes section of the side panel (`.vphi`) and in the help pop-over
  - "no names or health details" in every note/reason placeholder

  The help text says symbols are another layer of protection: clients can be told apart without names or details on screen.
- ⚠ OPEN: the prospect records themselves (concerns, safety screen, insurance, age/gender + a name-derived code) are likely PHI. Michael was asked whether to strip or hide those fields until a Google BAA / compliance sign-off is in place.

## c118 — "What Intake matched" on the clinician's decision card (Dec 3 2026)
- Saving the match: when Intake sends a match (`vpmSend`), the % match and the fits / partly / not-a-match lines are saved on the prospect as `hb.match` {pct, fit[], part[], gap[], at} (`vpmMatchSnap(p,sid)`; `vpmScore(row,p,force)` now has a force flag so it still scores when the clinician isn't currently "taking"). Items sent before this fall back to a live score from the clinician's own profile (`vpmMatchOf`).
- Clinician view:
  - The board's New-from-Intake card shows a "88% · Strong match" chip and "See what matched →".
  - The side panel for a new referral opens with **What Intake matched** (`vpmMatchHtml`): a big %, a band (80%+ Strong / 60–79 Good / under 60 Partial, `vpmBand`) and Matched / Partly / Not a match rows. At 80%+ it adds: "This client fits your profile well, so a decline should be for something your profile doesn't show — your reason goes to Intake."
  - The same block sits above the decline reasons.

## c119 — Intake: put the clinician on the chart in Valant, then send (Dec 3 2026)
- "Verify & send" is gone. A matched prospect shows two steps in the clinician's matched list (`vpmMatchedItem`, `.vch`):
  1. **Put <clinician> on the client's chart in Valant** → "✓ Done" (`vpmCharted(id,true)` sets `hb.charted`, `chartedAt`, `chartedBy`; Undo clears them).
  2. **Send to <clinician> →**, enabled only after step 1 (`vpmSend` refuses while `hb.charted` isn't set).
- Status lines (`vpmStatus`): "Matched — put the clinician on the chart in Valant" / "On the chart in Valant — ready to send". The Match queue's button is "✓ On chart in Valant", then "Send to <first> →"; filter and alert wording "to put on chart & send". The old confirm strip (`VPM.confirm`) is no longer rendered.
- The "What Intake matched" box no longer has the "decline should be for something your profile doesn't show" sentence (Michael).

## c120 — "What Intake matched" shows each item side by side (Dec 3 2026)
- `vpmScore` now also returns `rows[{g,a,y,r}]`: group, what the prospect asked for, the clinician's profile, and ok/pt/no/na. Groups:
  - Who & type of therapy (age group + Valant treatment types vs ages they see)
  - Format & office (asked format/offices vs their open hours that fit)
  - Concern / diagnosis, Modality and Referral type, one row each (the clinician's level from `vpmCred().t`: High experience / Moderate / Low experience / Specialty focus / Experienced / Affirming / Certified / You use it / Not listed / Prefer not to treat)
  - Valant concerns not on the profile list ("not scored")
  - Therapist preference
  - Room on your caseload
- `hb.match.rows` is saved at send. `vpmMatchHtml` shows a "They asked for | Your profile" table with ✓ / ~ / ✗ / – when rows exist, plus any licensure or safety notes. Older matches show the fits/partly/not lines.

## c121 — 48-hour hold after the final contact, then back to Intake as unresponsive (Dec 3 2026)
- Saving the 3rd (final) contact without reaching the client sets `hb.holdUntil` = now + 48 h (`VPM_HOLD_H`; `vpmHoldEnd` falls back to last attempt + 48 h). Saving with "Spoke with them" clears it and goes to booking.
- While holding, the client is NOT pushed toward booking:
  - Board card: "Holding until … — then back to Intake".
  - Side panel: "They got back to me" (contact pop-up titled "They got back to you", outcome pre-set to Spoke with them) plus an explanation.
  - It's off the to-do / alerts list (rank 7).
- When the hold ends, `vpmAutoReturn` (run in `vpmLoadMine` for the clinician and in `vppLoad` for Intake managers) moves it to stage 'returned' with `unresp:true`, retWhy "Unresponsive — no reply after 3 contacts and a 48-hour hold", and posts a Homebase note. Intake's status reads "Unresponsive — sent back … after 3 contacts and the hold" (Match queue → Returned).
- Rules already allow both (clinician: contacted → returned; Intake: manage).
- NOTE: c120 and c121 were built while the computer link was down. Copies are in /mnt/user-data/outputs/c120 and c121; commit c121 (it includes c120).

## c122 — Dates only on cards; "unresponsive" pop-up after the final contact (Dec 3 2026)
- Deadline lines (`vpmDueTxt`, board card, Intake status) show dates only, no times.
- Saving a final contact with no reply opens a pop-up (`VPM_UNRESP`): "It looks like this client is unresponsive" — they stay on the board for 48 hours (until <date>) in case the client gets back to them, then Homebase sends them back to Intake to archive; if the client gets in touch first, open the card and tap "They got back to me" to update the workflow. Button: OK, got it.
- c120–c122 are committed together (the link to the computer was down for c120/c121).

## c123 (Dec 3 2026) — Client Intake split: Client Intake (Clinical Corner) + Intake Traffic Control (Admin Logistics)
- Nav: `nav-intake-finder` ("Client Intake") moved to the top of Clinical Corner. New `nav-traffic` ("Intake Traffic Control", 🚦) under Admin Logistics → page `traffic` (`#page-traffic` / `#traffic-body`). Both pages render through `renderIntakeFinder()`; `IF_MODE` ('ci' | 'traffic') picks the body and the tab set. `showPage('traffic')` reloads prospects (`VPP.loaded=false`).
- Access: `trafficCan()` = `ifFullView()||vppCan('view')`, checked first in `canSeePage` and in `pvPage` (overrides custom-role page lists).
- Client Intake tabs: Therapist Workflow (`mine`, the board — unchanged) + Profile status (`stale`, site leads / supervisors). Tab strip hidden when only one tab. On `mine`, a compact "How your matching is going" strip (`itcCard`, option 1: four stats with full titles + Better / Within / Below practice-average bubble, profile tip under 85% taken) sits above the board; the board is in a teal-outlined panel (`.itc-wfhi`).
- Traffic Control tabs: `wfs` Therapist Workflow Status (new, `itcWfsTab`: 5 practice KPIs + one row per therapist: New / Contacting / Waiting / Booked 30d / Returned 30d + Took / Answer / Reach out / Booked % coloured vs practice; click a row → their clients with symbols) · `match` Intake Matching (existing `vpmTab`) · `risk` Risk & Screening (placeholder until BAA / compliance sign-off — `itcRiskTab`) · `manual` Manual match (`ifMatchTab` + Openings calendar `ifCalTab`, now with Location chips `IF_CALSITE` via `itcCalSites`, IP / V labels) · `ps` Prospect Status (`itcPsTab`: Needs Intake inbox (layout B) + All prospects (`vppListTab`, incl. CSV upload) / Sent & in progress (`vpmQueueTab`)). Old IF_TAB values map: vpp/queue → ps, teams/cal → manual. Default IF_TAB = 'wfs'.
- Needs Intake (`itcTodoLists` / `itcTodoHtml` / `itcDo`): returned (unresponsive → Archive as unresponsive / Rematch / Holding list; other returns → Rematch / Holding list / Archive), declined (stage new + last `declined[]` and no `hb.declAck`), therapist didn't answer in 48 h (sent & overdue → Send back to <name> (new `due`, `hb.resent++`) / Find a new therapist (adds a declined entry) / Holding list). New stage `hold` (Holding list, `hb.holdWhy` from `ITC_HOLDR`, `hb.holdAt`); archive = stage `closed` + `archAt/archWhy/archUnresp`. `itcDupTag` flags a prospect whose Valant ID was archived as unresponsive (shown in match rows via `vpmSum`, the pool list and detail).
- Stats (`itcStats`, last 90 days from hb): sent (incl. declines), took = taken ÷ answered, answer = resp.at − sentAt, reach out = first att − resp.at, booking = booked ÷ taken; per therapist, team, practice. Intake's visit saves `prospects/_stats` + `prospects/_st_<staffId>` (`prospectStore.saveStats`, throttled 6 h); therapists read their own via `prospectStore.myStats` (rules: `id == '_stats' || id == '_st_' + myStaffId()`). `prospectStore.all()` skips ids starting with `_`.
- Matching: `VPM_FLOOR=75` (suggested matches / "fit" counts); format & site must match when the prospect asked for virtual or in person (no matching openings → ruled out).
- Not yet built (needs profile fields or compliance sign-off): insurance-accepted as a required match, numeric age ranges with the 2-year margin (current rule = age group must be one the clinician sees), session-time ±2 h, the new priority weights, Risk & Screening review. Mockups: Claude outputs/intake-therapist-first-v2.html, intake-traffic-control.html.

## c124 (Dec 4 2026) — approved screens ported; Client Intake = therapist workflow only
- Client Intake shows only the Therapist Workflow (Profile status tab removed from this page — not placed elsewhere yet).
- Manual match (`imsTab`, state `IMS`) now follows the approved preview: left "Client's request" (pick a waiting prospect to prefill via `imsFill`/`vppFilters`, or blank) with tickable rows — Required: insurance (disabled until profiles list accepted insurance), client age group · Priority: format (Virtual only / In person only / Hybrid OK), site, therapist identity, session time ±2 h, modality · Nice to have: who's coming, concerns chips. Right: openings calendar (`imsCalHtml`, heat grid over `IP_DAYS`×`IP_HOURS`, All / IP / V + location, click an hour) + available clinicians + "Close — missing one preference" (never a required miss). Click a clinician with a prospect picked → their side-by-side (`vpmScore(...).rows`) + "Select … for …" (`vpmMatch`) then the existing chart → send steps (`vpmMatchedItem`). `ifMatchTab`/`ifCalTab` remain in the code but are no longer on any tab.
- Prospect Status (`ipsList`, state `IPS`): default "All clients" simple list (status / therapist / Valant ID search; click → prospect card = `vpmOpenDr(id,'i')`), plus "Upload & prospect pool" (`vppListTab`) and "Sent & in progress" (`vpmQueueTab`) views under the Needs Intake inbox.
- Intake Matching (existing `vpmTab`) gained the approved pieces: sorts "Needs the most / Waiting the longest (`itmLast`) / Onboarding (`itmOnb`, Date of Hire < 90 days)", matching score + Onboarding tags next to names (`itmBadges`, from `ITM_S`), and Best fit / Better fit on each prospect (`itmFitTag`). Its right-hand panel is still the original layout.
- PROCESS (agreed Dec 4): the approved mockup is the spec. Port its markup/CSS onto real data rather than re-using older screens; before committing, compare the built page with the approved mockup side by side and list anything that can't match (missing data). Approved mockups: Claude outputs/intake-therapist-first-v2.html (matching, manual match, prospect status, score card), therapist-score-options.html (option B → compact v1 on Client Intake), intake-traffic-control.html.

## c125–c126 (Dec 4 2026) — Intake Matching panel as approved; type of therapy must match
- c125: `vpmTab`'s right-hand panel is now `itmPanel(cur,can,first)` (approved Dec 3 preview): clinician header (photo, name, score / Onboarding tags, openings, sent & pending) → profile tags (sees, format & sites, openings, modality, identity) → "Matches for <name>" (75%+ only; row = Valant ID, NEW (requested ≤ 3 days, `itmNew`), duplicate tag, summary, Best fit / Better fit, %; click opens steps + `itmChecklist` "They asked for | <name>'s profile" grouped Required / Priority / Nice to have via `ITM_GRP` + "Select … for …" → `vpmMatch`) → "In progress with <name>" (matched / returned, `vpmMatchedItem` chart → send) → "Sent to <name>". Top strip `itmTop`: Upload Valant CSV (→ Prospect Status › Upload & prospect pool) + 🔔 new matches. Styles `itmCss()`. State `ITM.open`. The left clinician list keeps its original look (approved sorts + tags added in c124).
- c126: `vpmScore` splits the old "Who & type of therapy" into two must-matches against the clinician's "Ages and client types you see" chips (`c.ages`): Type of therapy (couples / families / groups must be selected; individual fits all) and Age group (individual therapy only; skipped for couples / families / groups). Manual match: "Type of therapy" (Individual / Couples / Families / Groups) moved to Required; when it's couples / families / groups the age-group row doesn't apply.

## c127 (Dec 4 2026) — Control Panel permission fix
- Bug: `pvHbmSections()` used `pvCan(area,'manage')`, which ignores scope, so everyone with "manage their own" (every clinician has `ip` manage-own for their own Clinical Profile; `mtg` for their own meetings) saw Homebase Control Panel → Clinical profile questions (and Group control panel / Meeting & admin time settings where `mtg` manage-own was given).
- Fix: Control Panel sections need the ability at practice-wide scope (`pvSc(area,lv)==='all'`; areas without a scope return 'all'). Checked: therapist / supervisor / Intake templates → no Control Panel; CTM → Office settings only; SLT / Super Admin unchanged.
- Merge note (Dec 4): Will's Insurance Panels page (`nav-insurances`, `tinsRender`) merged alongside c123–c126; the two index.html conflicts (nav line + showPage line) were resolved by keeping both sides.


## c130 (Dec 6 2026) — CEU / Employee File uploads fixed for everyone
- Cause: storage.rules `staffFiles/{staffId}/…` allowed only `isAdmin() || isSelf(staffId)`, and both need `firestore.get/exists`, which this project's Storage rules can't use — so only the three hardcoded accounts could upload or download. Clinicians' "Add a certificate" in Training & CEU failed with "Upload failed".
- Fix (storage.rules): `get` (not list) and `create` / `delete` for any signed-in practice account; create/delete only for ids shaped `ceu_…` / `doc_…`; `update` stays admin. Who can see a file is decided in Firestore (the `staffFiles` doc / Employee File `_files` list holds the path, behind the CEU / Employee File permissions).
- `fileNewId()` now adds 12 crypto-random characters (was 5 from Math.random) so file addresses can't be guessed.
- Deploy storage rules too: `firebase deploy --only hosting,firestore:rules,storage --project advance-intranet`.
- Real fix later: put role / staffId in an auth custom claim (Cloud Function) so Storage rules can check "their own folder" without Firestore.

## c131 (Dec 7 2026) — Insurance Settings page + recurring reminders / audience picker for Notifications
- Rebased on Will's Dec 4 save fixes (fieldPatch / persistStaff / capDateOf). The c128 "Add a prospect + override" work was DROPPED
  at Michael's request (Intake Traffic Control is being overhauled from a new spec).
- Insurance Settings (Admin Logistics, page `inssettings`, `#iss-body`): read-only APP Behavioral Health Insurance Catalogue (MA 2026)
  embedded as `<script type="application/json" id="hb-ins-data">` (public payer/product reference data — no client data).
  Tabs: plan catalogue, BH routing, card names/aliases, verify queue, 2026 changes, sources, data dictionary. `issCan()` = Intake
  (trafficCan) or Insurance Catalogue viewers. Functions: issData, issRender, issDetail, issCss.
- Control Panel → Notifications:
  - Recurring reminders: `a.rep = {f:'none'|'weekday'|'weekly'|'biweekly'|'monthly', days:[0-6], dom:'1'..'28'|'last', len:1-7}`.
    Series runs start → end (optional); each time it comes round it shows for `len` days. Helpers: hbmRepOn, hbmFires, hbmRepShowing,
    hbmRepNext, hbmRepText, hbmRepHtml/Read/Switch. hbmStatus gains 'between' (list pill "Repeating", shows next date).
  - Audience: `aud.type='pick'` = {teams, roles (staffRolesOf), titles (staffTitleOf), groups (HBM_GROUPS), people (staff _id)};
    anyone matching ANY pick gets it. Old 'teams'/'groups' audiences still match and open in the picker. Live "Goes to N people" line
    (hbmAudCountLive). Stored in the same kv `app_practice_alerts` — no rules change.

## c132 (Dec 7 2026) — Intake Traffic Control overhaul (Michael's sketches + CSV rules)
- Tabs: Therapist Workflow Status · Intake Matching · Risk & Screening (Manual match / Prospect Status retired; old IF_TAB values map to
  'match'; "⬆ Upload Valant export" = hidden tab 'upload' → itcPsTab pool). Module `itx*` (state ITX).
- Intake Matching (layout C, chosen Dec 7): status tabs All · To match · Review first · No match yet · Put on chart · Ready to send ·
  Sent back · On hold · Unresponsive / archived (All excludes archived). Columns: Prospect (click → details + editable Valant code via
  vppFixCode, manage only) · Status (pill + one note line, itxNote) · Waiting · Client chips · Matches (faces + first name + %) · Next step.
  Statuses: itxPst / ITX_PST. Sort by header (itxSortBy).
- Scoring itxScore (weights ins25 age15 type15 fmt10 loc10 | ident7 lang6 cond7 slot5; must-match fail = excluded; floor VPM_FLOOR=75;
  the client's requested clinician (prefSid) always shows, greyed ✕ if failing — Intake only).
  - Insurance: Insurance Panel (TINS.rows, providerIns) is the source of truth. PAR always ok; ITX_I2 statuses ok only if the plan's note
    isn't "No Incident to" (so a Psych I on HNE/MBHP etc. must be PAR). All of ins1/2/3 must pass. Card name → panel via ITX_ALIAS,
    TINS_PLANS carve-out notes, and the Insurance Settings catalogue BH routing (itxKeysFor). tinsLoad is wide for vpp viewers.
  - Age: prefTypes ("Taking new clients") bands, else clinical `ages` (partial); ±2 years except across the 18 line.
  - Type: prefTypes full, clinical `ages` partial. Format/location from slots + Team/offices/extraSites.
  - Conditions: ITX_VCOND maps Valant's condition list → best related Clinical Profile term (dx/pops/modalities); counts only on screen.
- Therapist Workflow Status: KPI cards (from itcWfsTab) + one row per prospect: Prospect · Therapist · status pill + step bar + detail ·
  In pipeline. Expand = details + Intake actions (itcDo resend/newther/rematch/hold/archive, Notes, Take back).
- vppRow now also keeps ins3, contact (preference only), lang, refCat. Never Reason / free-text safety answers.
- firestore.rules: providerIns read adds pvLv('vpp') >= 1.

## c133 (Dec 7 2026) — Intake Matching statuses follow the real workflow + full prospect details
- Workflow: upload → ranked automatically → Needs match (Intake approves) → Chart & send (step 1 put therapist on the chart in Valant,
  step 2 send) → With therapist (their Client Intake workflow) → Booked. Therapist declines or client unresponsive → Kicked back → Reassign.
- Tabs/ITX_PST: All active (excludes Booked + archived) · Needs match · Chart & send · With therapist · Kicked back · On hold · Booked (30 days)
  · Unresponsive / archived. itxPst maps hb.stage; "Review first"/"No match yet" are now notes on Needs match.
- Kicked back: the returning therapist is left out of the new ranking; "Reassign X to Y" (itxReassign) records them in hb.declined then vpmMatch.
- Prospect details (itxInfo0) grouped like Michael's CSV: Request · Insurance (1/2/3, secondary, out of pocket, intern) · Client (age, gender
  identity, language, state) · What they're asking for (treatment types, appointment type, locations, conditions) · Therapist preferences
  (genders, races, ethnicities, languages, requested therapist — Intake only) · Safety screen (Yes/No). Reason + free-text safety answer are
  still not imported (firestore.rules blocks 'reason'; no-PHI rule) — waiting on Michael.

## c134 (Dec 7 2026) — Intake next-step actions + Intake notes
- Next step cell = primary button + "More…" menu (itxMenu → itxDo): 🔎 Find another match (ITX.find → itxFindHtml: everyone taking new
  clients, closest first incl. below 75% and must-match fails with the reason; "Match with X" → itxPick → itxReassign, confirm on a fail),
  ⏸ Hard to place — Insurance / Limited availability (prospect) / Requirements too specific / Other (stage 'hold', holdWhy "Hard to place — …";
  tab renamed Hard to place), ✎ Add a note, Archive.
- Intake notes: prospects/{id}.inNotes = [{t ≤500, by, at}] (last 50), Intake-only, shown in the prospect details on both tabs (itxNotesHtml /
  itxNoteAdd) with a ✎ count by the code. Field name avoids 'notes' (blocked by rules for Valant's notes).
- itxSites: extraSites are {site, avail, freq} objects — use e.site.

## c135 (Dec 7 2026) — one Action dropdown per prospect + card-style status tabs
- Next step column → "Action": one <select class="itx-act"> per row on every tab (itxMenu(p,k,ms) → itxDo), grouped with optgroups by status:
  Needs match (review best match / find another / hard to place ×4) · Kicked back (reassign to best / find another / hard to place) ·
  Chart & send (on the chart / send / not on chart yet / undo / find another) · With therapist (resend + new therapist when overdue, notes
  thread, take back) · Hard to place (back to Needs match / find another / change reason) · Archived (reopen) · always See details, Add a note,
  Archive. itxNext is no longer used in the matching table.
- Status tabs are cards (count + label, coloured top border = status colour), 8 across (4 under 1100px). Old tab CSS renamed .itx-old*.

## c136 (Dec 7 2026) — identical action list on every row + Intake's own tab categories
- Tabs (itxCat): All prospects in pipeline (everything but archived) · Ready to be placed (needs match / kicked back with a 75%+ option) ·
  Hard to match (no clinician ≥75%) · Needs screening (hb.stage 'screen', or safety-screen yes until screenOk) · Holding pattern ('hold') ·
  Unresponsive / archived ('closed'). The Status pill still shows the detailed step (Kicked back, With therapist, Chart & send, Booked…).
- itxMenu: the SAME list for every prospect on Intake Matching AND Therapist Workflow Status (new Action column): Place (match with best,
  find another / reassign, mark on chart, send, undo / take back) · Therapist follow-up (send back 48h, notes with therapist) · Screening
  (send to screening, screening done) · Holding pattern (Insurance / Limited availability / Requirements too specific / Other) · Prospect
  (details, note, reopen, archive). Always clickable; impossible steps explain themselves (toast). Hold/screen/archive/reassign on a client
  who is with a therapist confirms once, then takes it back (records hb.declined {why:'Taken back by Intake'}) — itxPatch / itxOkPull.
- New stage 'screen' (Intake-only; therapists can't read it — rules unchanged).

## c137 (Dec 7 2026) — Traffic Control locked: tab order, upload on top, matching criteria audit
- Tabs: Intake Matching (default on entering the page) · Therapist Workflow Status · Screening (was "Risk & Screening").
- Valant upload panel at the top of Intake Matching (itxUploadHtml → vppFile / vppSave "Save and rank matches"); old Upload tab only via ifTab('upload').
- Criteria audit vs Michael's CSV: every "Include = TRUE" column parses (tested with the exact headers). Added: client Gender Identity → therapist
  identities (itxIdTerms: trans / nonbinary terms); in-person openings at a clinician's extra sites count for format + location (itxExtraSlots).
  Requested clinician: greyed ✕ only when insurance fails; insurance OK but something else off → highlighted "★ asked".
  ITX_ALIAS tightened (generic "Partners" no longer maps to Carelon).
- Not built yet: Risk & Screening ranking from the four safety questions; Reason / free-text safety answer (PHI — awaiting decision).

## c138 (Dec 7 2026) — More filters + "requested" wording
- Intake Matching bar: search · insurance · format · "⚙ More filters" (ITX.more) → compact panel of selects (ITX.f): Location (incl. Virtual only),
  Age group, Therapy type, Waiting (7/14/30/60+), Condition, Language, Clinician (a ≥75% match or the assigned therapist), Flag (requested
  therapist / safety yes / Intake notes / code to double-check / open to an intern). Active filters show as removable chips + Clear all.
- Wording: the client's requested clinician is "requested" everywhere (★ requested, "requested Alex", legend).

## c139 (Dec 7 2026) — multi-select filters, clinician-openings search, Screening tab
- Intake Matching filters are pill dropdowns (<details class="itx-dd">, ITX.dd = open one; click outside closes) with checkboxes — OR inside a
  filter, AND across (ITX.m = {key:[values]}; itxTog). Filters: Insurance, Format, Location, Age group, Therapy type, Waiting (ranges),
  Condition, Language, Therapist preference (genders/races/ethnicities), Gender identity, Clinician, Status, Referral source, Flags.
  "🗓 Clinician openings": Days, Time of day (IF_TIMES), Opening format, Opening location — keeps prospects with a ≥75% match (or assigned
  therapist) who has an opening in those windows, and the Matches faces show only those clinicians. Chips + Clear all. ITX.ins/ITX.fmt retired.
- Screening tab (traffic 'risk' → itxScreenTab): prospects whose itxPst is 'screen' (safety "yes" until cleared, or sent by Intake).
  Shows the three Yes/No answers, screening status (Intake to review / With the screener), waiting, the same action list. Intake reads the
  client's elaboration in Valant (not imported — Michael, Dec 7). New actions: Refer to the screener (hb.screenRef), Screening done.

## c140 (Dec 7 2026) — Manual search criteria (collapsible), add a prospect by hand, delete
- The filter pills sit behind one "🔎 Manual search criteria" toggle (ITX.crit); active chips stay visible when collapsed.
- "＋ Add a prospect by hand" (itxAddOpen / itxAddSave): same fields as the Valant export, grouped like Michael's CSV (Valant code only, no
  names/DOB/contact). Saved via prospectStore.patch(id,row) with manual:true (+addedBy/addedAt; st 'Manual entry'); vppSave / vppFile never
  mark manual prospects "not in latest upload". ITX_VLIST = Valant's condition list.
- Delete permanently (action list → itxDelete, confirm; blocked while with a therapist): prospectStore.remove → deleteDoc.
  firestore.rules prospects delete: isSuperAdmin() || pvLv('vpp') >= 2.

## c141 (Dec 7 2026) — Intake override: match with any clinician
- Action list → Place → "Match with any clinician (override)" (itxDo 'any' → ITX.find + ITX.findAll): every active clinician (incl. not taking
  new clients), name search (ITX.fq), score or must-match reason shown. "Find another match" can switch to "Show every clinician" too.
- Below 75% or a must-match miss → itxPick asks for a reason (ITX_OVR: Client requested this clinician / Continuity of care / Clinical
  judgment / Only option with an opening / Other) and stores hb.override {why,pct,by,at} after the match; Chart & send status shows
  "Intake override (reason)". The therapist who currently has / returned the client is left out of the list.

## c142 (Dec 7 2026) — Intake tasks tab + Super Admin "start over"
- Tabs: All prospects in pipeline · Intake tasks · Ready to be placed · Hard to match · Needs screening · Holding pattern · Unresponsive / archived.
  itxCat(k,ms,p): Intake tasks = Chart & send (matched: put therapist on chart → send), Kicked back (declined / unresponsive / returned), and
  sent-but-overdue therapist answers. New prospects stay in Ready to be placed / Hard to match.
- Live-data reset: Super Admin sees "Start over (delete all prospects)" in the upload panel (itxClearAll, type DELETE) → prospectStore.clearAll
  deletes every prospects/* doc (incl. _imports, _stats, _st_*) in batches. Rules already allow Super Admin delete. Then upload a fresh export.

## c143 (Dec 7 2026) — Intake Matching tabs reorganized to Michael's sketch
- Tabs (ITX_TABS / itxCat → [tab, sub]; sub-pills ITX_SUBS / ITX.sub):
  Prospect upload — all prospects (every prospect ever, any status incl. booked, archived, not in latest upload) ·
  Needs assignment (New & reassigns = Needs match + Chart & send + therapist overdue to answer · Kicked back prospects) ·
  Needs screening · Refer out · Holding pattern / Archive (Hard to place — waiting list · Archived / unresponsive).
  Intake tasks / Ready to be placed / Hard to match tabs retired (the "nobody at 75%+" note stays on the row).
- Refer out: new hb.stage 'referout' (itxPst 'refer'). Actions: Refer out · Open referral email draft (mailto: with subject/body
  ITX_REFER_SUBJ / ITX_REFER_BODY, NO address — Intake adds it from Valant) · Mark referral email sent (hb.referSentAt/By).

## c144 (Dec 7 2026) — kicked-back therapist shown crossed out, never re-offered
- Kicked back rows: the therapist who returned / declined the client shows first in Matches, greyed with a red ✕ badge, name struck
  through, "✕ kicked back" (.itx-face.kb, not clickable).
- itxMatchesFor and Find another match leave out everyone in hb.declined plus the returning therapist (incl. a requested clinician who
  declined). The override "any clinician" list still shows them, with "Declined this client" as the reason.

## c145 (Dec 7 2026) — "With therapist" tab replaces Therapist Workflow Status
- Intake Traffic Control page tabs: Intake Matching · Screening (the Therapist Workflow Status page tab is gone; old IF_TAB 'wfs' opens
  Intake Matching on the With therapist tab).
- Intake Matching tabs: Prospect upload · Needs assignment · With therapist · Needs screening · Refer out · Holding pattern / Archive.
  With therapist sub-tabs: Waiting on therapist · Overdue answer · Taken — contacting · Booking · Booked (30 days). Practice KPI cards
  (from itcWfsTab) show above the list; the Status cell shows the step bar (Sent → Answered → 1st → 2nd → 3rd attempt → Booked).
  Overdue answers now live here (sub-tab, red), no longer under Needs assignment. itxWfsTab is kept but not routed.

## c146 (Dec 7 2026) — client history follows them + automatic return from the holding pattern
- itxPast(p): every therapist the client has been with (hb.declined + a returned/held sid), oldest first. Shown crossed out (.itx-face.kb,
  label kicked back / unresponsive / no answer / taken back) at the front of Matches on EVERY tab, and excluded from new match options and
  Find another match. Holding/archiving/screening a returned client now records the returning therapist in hb.declined (itxPatch).
- Prospect details gain a History section (itxHistHtml): request, each therapist and why, override, screening, hold, back from holding,
  refer out / email sent, archived, current therapist step.
- Auto un-hold (itxAutoUnhold, after each Intake Matching draw, manage only): a 'hold' prospect moves to stage 'new' (Needs assignment)
  when a clinician who wasn't a 75%+ match at hold time becomes one (hb.holdMatches recorded on hold; lazily initialised for older holds).
  Sets unholdAt/unholdSid/unholdWhy; row note "↩ Back from holding — X is now a match"; toast.

## c147 (Dec 7 2026) — action lists per stage + Remind therapist
- itxMenu: With therapist (k 'ther') → Take client back · Remind therapist · See details · Add a note (Booked → details + note only).
  Kicked back (k 'back') → Place = Find another match / reassign · Match with any clinician (override); then Screening, Refer out, Holding
  pattern, Prospect (no "match with best", chart/send, or therapist follow-up). Other stages keep the full list.
- Remind (itxRemind): appends an Intake note to hb.notes worded for the step (ITX_REMIND) → the therapist's Client Intake card shows
  "💬 new from Intake"; logged in hb.reminders (shown in the status note + History; asks before a second reminder within 12 h).

## c148 (Dec 7 2026) — toolbar per tab
- "＋ Add a prospect by hand" only on the Prospect upload tab (left, where Manual search sits elsewhere). "🔎 Manual search criteria"
  (and its filters/chips) only on Needs assignment; filters and the clinician-openings filter apply only there (onAssign). Other tabs:
  Valant-code search only.

## c149 (Dec 7 2026) — row layout + holding-pattern actions
- Intake Matching columns (percent widths): Prospect · Status · Waiting · Client (condensed: insurance bold, then age · type, then
  format · locations) · Previously with (itxPast, oldest first, small greyed avatar + struck name + "✕ kicked back/unresponsive/…") ·
  Matches · Action (dropdown placeholder "Actions"). Past therapists no longer sit inside Matches.
- Holding pattern + archived action lists = Place: Reassign — find another match · Match with any clinician (override) · Back to Needs
  assignment / Reopen; then Screening, Refer out, Change hold reason (hold only), Prospect (details, note, archive, delete).

## c150 (Dec 7 2026) — Manual search criteria: clinician profile + incident-to insurance + gender preference
- Prospect row of filters: Insurance now starts with "Incident To payers (Psych I can take)" / "No Incident To payers (Psych II /
  credentialed only)" (itxNoI2: any client insurance maps to a TINS_PLANS plan noted "No Incident to"), then companies.
  "Client wants therapist gender" (Female / Male / Non-binary / No preference; itxGenderWant from Valant pGen) replaces Therapist
  preference + Gender identity.
- New "Clinician profile" row (narrows the Matches faces and keeps prospects with ≥1 such clinician, like Openings; itxProfOk):
  For this client (matches the client's gender preference / treats their listed conditions), Therapist gender (itxTherGender from
  Pronouns + nonbinary identity), Credential (Psych I / II / other via staffRolesOf+title), Modalities (incl. certified), Specialties &
  populations (c.pop), Diagnoses (c.dx; not "prefer not to treat"), Ages & client types (prefTypes/ages), Identities; then 🗓 Openings.
- Scoring adds "Therapist gender" (nice to have, weight 6): client's gender preference vs therapist pronouns.

## c151 (Dec 7 2026) — Previously with / Current matches as aligned rows
- Both columns render one row per clinician (avatar left, full name + one status line right), stacked and left-aligned (.itx-mr / .itx-pwr).
  Previously with: struck-through full name + "✕ kicked back / unresponsive / …". Current matches (header renamed): name (★ if requested)
  + "77% match", or for a requested clinician "Requested · 82% match" or "Requested" + red "✕ does not match" (any must-match fail, not
  just insurance — requested ≠ match). Assigned clinician (chart/with therapist/booked) shows "Matched/Assigned/Booked · %".

## c152 (Dec 7 2026) — one-word kick-back reason
- Previously with shows "✕ <reason>" (itxPastLabel): Schedule, Scope, Insurance, Caseload, Conflict, Unresponsive, Other provider,
  Withdrew, Cost, Other, No answer (48 h), Taken back; falls back to "Kicked back". Full reason stays in the hover text and History.

## c153 (Dec 7 2026) — chart → send in one step
- Action "Mark therapist on the chart → send" (itxDo 'chart'): marks charted, then a confirm "✓ X is on the chart in Valant. Ready to send
  CODE to X now?" → vpmSend. Cancel leaves it charted (Ready to send; Send stays in the action list).

## c154 (Dec 7 2026) — Chart & send actions
- k 'chart' action list: "<Name> is on the chart → send" (or "Send to <Name>" once charted) · "Reassign — find another match" · See details · Add a note.

## c155 (Dec 7 2026) — therapist workflow ↔ Intake Traffic Control integration audit (therapist side unchanged)
- Verified end to end (preview): Intake match → chart → send → therapist's Client Intake board (+1, Remind shows as unread Intake note) →
  take → decline/return → Intake sees Kicked back with the one-word reason, therapist excluded from new matches → reassign → Intake take back.
- Fixes: itxPst compares the latest decline with hb.declAck (a 2nd decline after an earlier acknowledged one now shows as Kicked back);
  itxReassign keeps history fields (screening, hold, refer, archive, unhold, reminders, therapist↔Intake notes) across vpmMatch's fresh hb;
  Intake "Undo / take back" uses itxPatch (records "Taken back by Intake", keeps history) instead of vpmUnmatch.
- Intake notes moved to their own docs prospects/_n_<id> {list} (prospectStore.setNotes; all() attaches them as inNotes; remove() deletes
  both). Therapists can read their assigned prospect doc, but not _n_ docs (rules: read needs vpp ≥ 1 for docs without hb). Old inNotes on
  prospect docs are still read as a fallback until overwritten.
- Still readable by the assigned therapist at the data level (not shown in their UI): prefSid (requested clinician) and hb.declined history.

## Go-live checklist for Intake Traffic Control (Dec 7 2026, Michael's decision: START OVER)
1. Commit + push everything (index.html, firestore.rules, CLAUDE.md). Delete public/index-2.html (stray copy) first.
2. `firebase deploy --only hosting,firestore:rules --project advance-intranet` (rules: Intake reads the Insurance Panel; Intake can delete prospects).
3. Michael (Super Admin) → Admin Logistics → Intake Traffic Control → Intake Matching → upload panel → "Start over (delete all prospects)" → type DELETE.
   Clears every prospect, Intake notes, upload log and matching stats; any client on a therapist's Client Intake board disappears (tell therapists).
4. Upload a fresh Valant prospect export → "Save and rank matches".
5. Check: Insurance Panel statuses are current; therapists' Clinical Profiles + "Taking new clients" + Pronouns are filled in (gender matching).

## c156 (Dec 7 2026) — "Why does this person see what they see?" (permissions diagnostic)
- Investigated "SLT members listed as Super Admin see less when viewed as". In code a Super Admin (roleOf = ROLE_MAP 'superadmin') viewed
  through "Viewing as" gets exactly the god view (tested pv on + legacy: same pages, Control Panel sections, Capacity = all). Being in the
  Senior Leadership JOB ROLE only adds the SLT template — it is not Super Admin. So the difference must come from live data: the person's
  sign-in level isn't Super Admin on the record being viewed, a duplicate staff record, or no/mismatched email.
- Added pvWhyOpen(): "Viewing as" menu → "🔍 Why does this person see what they see?" — shows sign-in level, Senior Leadership role,
  permission templates (+ Capacity scope), old custom role, email on record, and any duplicate records (same name/email) with their levels.

## c157 (Dec 7 2026) — therapist board didn't show a client Intake sent (live test, Bri Richard)
- vpmLoadMine cached the board for 60 s regardless of WHO (VPM_MINE) → "Viewing as" a therapist right after another view showed the
  previous person's (empty) board. Cache is now per person (VPM_MINE_SID) and setViewAs clears it (+ ITC_MY).
- prospectStore.mine swallowed query errors (returned []); it now logs and returns null. When the viewer can read every prospect
  (Intake / Super Admin, vppCan('view')), the board is also built from VPP.rows (hb.sid === them, stage sent→returned), so Viewing as
  always matches what Intake sent.
- firestore.indexes.json: composite index prospects (hb.sid ASC, hb.stage ASC) for the therapist query (== + in) — deploy with
  `firebase deploy --only firestore:indexes`. If a therapist's real sign-in still shows nothing, check the console for
  "prospectStore.mine" and use "Viewing as → Why…" to rule out a duplicate staff record (Intake sends to the record with the Clinical Profile).

## c158 (Dec 7 2026) — Employee File "Gender" (required) drives therapist-gender matching
- New staff field 'Gender' (Female / Male / Non-binary). Required for everyone (CONFIG requiredProfileFields + migration for saved
  lists) → shows as Missing in red to HR/admins. Admin edit form (ef-gender select, Personal section after Pronouns), profile view,
  and "Update my information" (required select; selfEditSave blocks a blank). firestore.rules selfStaffOK allows 'Gender'.
- itxTherGender now reads ONLY s['Gender'] (no pronoun/identity inference). It is the only Intake matching input outside the Clinical
  Profile for Intake: client "Preferred Provider Genders" (itxGenderWant) vs therapist Gender — scoring (nice to have) + Manual search
  (Therapist gender, "Matches the client's gender preference").
- Client availability: Valant's availability answer is not in the CSV export (Michael checking with Valant) — no availability matching yet.

## c159 — Intake Traffic Control: "Find a therapist" tab
- New page tab between Intake Matching and Screening (`IF_TAB==='find'` → `itfTab(IF_DATA)`). Therapist-only search, never touches prospects.
- State `ITF={m,age,dd,q,open,all}`; `itfCheck(r)` applies every picked criterion (AND): insurance (Insurance Panel via `itxStOk`, plus Participating-any / Incident-to groups), client age, therapy type, format, location, therapist gender (Employee File Gender), credential, Valant conditions, modalities, specialties/populations, diagnoses, ages & client types, identities, openings (day / time of day / format / location, incl. extra sites).
- Defaults to therapists taking new clients; checkbox includes the rest. Row: avatar, credential·gender·team, spots, accepted plans, openings, Clinical profile button (`ipOpenFor`).
- Outside-click closes `ITF.dd` dropdowns along with `ITX.dd`.

## c160 — Decimal group attendees + payroll adjustments with reasons
- **Decimal attendees:** the staff "Clients who attended" box was stripping anything that wasn't a digit, so 1.5 turned into 15 or 1. It's now a decimal text input (2 decimals max; a comma is read as a decimal point), and the +/− buttons keep the decimals. `grpHc(v,strict)` replaces every `parseInt(headcount)`: staff save, payroll calc (`grpRecs`), Groups tab, manual payroll adjustment (`padj-hc`). Pay = attendees × groupRate (1.5 × $17 = $25.50); capacity = attendees × groupClinPer × hours.
- **Payroll → Group sessions:** each unpaid row has "✎ Adjust", which opens the `ppuGrpEdit` dialog (group name, code, date, start, length, attendees). A **reason is required**.
- **Payroll → Meeting & Admin Time:** fixed a broken Edit. `ppuMtgFormHtml` was never rendered, so Edit did nothing; it now renders while `PPU.mEdit` is set, labelled "Adjust", and also needs a reason (`#pm-why`).
- **What is stored:** each adjustment saves `adjLog[{at,by,note,chg}]` (last 20) plus `adjNote/adjustedBy/adjustedAt` on the meetings doc, and writes `time.adjust` to the pay-period audit. `chg` is an automatic diff (e.g. "attended 4 → 1.5").
- **Where it shows:** `ppuAdjHtml` displays the adjustment on the payroll rows; the staff Meeting & Admin Time list shows "✎ Adjusted by payroll · date: reason". If staff re-edit the entry, `adjLog` is kept.
- **Tests:** flows.js has 2 new flows (group adjust, admin adjust) and the group-log flow now enters "1,5". 15 flows pass.

## c161 — Emergency & Safety: CTM + leadership emergency cells
- **Where it shows:** the Emergency numbers box on the Emergency & Safety page (`safetyNumbersHtml`), per selected site, now lists the site's **Clinical Team Manager(s)** (`safetyCtms`, matched on Title/Service Types: "clinical team manager" or "CTM"), then **Leadership** for everyone (`SAFETY.doc.leaders` = staff ids in `app_safety_doc`).
- **Choosing leadership:** page editors (`safetyCanEdit`) click "Choose" to pick the leaders; `safetyLeadTog` saves the list. `safetySave` keeps `leaders` when it saves the page text.
- **Where the numbers come from:** a new Employee File field, **'Emergency Cell'** (Contact section, admin editor). It lives on the public staff record and is shown to all staff. It is deliberately separate from the private 'Alternate Phone' (staffPrivate), which is never shown here. If a person has no number, editors see "No emergency cell — add it on their Employee File"; everyone else sees "Cell not listed yet".
- **Rules:** no rules change, because admins write staff docs. `selfStaffOK` does not include 'Emergency Cell' (staff can't set it themselves).
- **Not in scope:** the clinical supervisor line was dropped per Michael. Leaders and numbers are never hard-coded; they are set in the app.
- **Preview:** a preview-only script sets fictional cells and leaders.

## c162 — Practice notifications can be cleared per person
- **What changed:** practice-wide notifications and reminders (Homebase Management → Notifications, `app_practice_alerts`) used to show until their end date with no way to clear them. Each one now has **Done ✓** in Needs your attention (`palDone`).
- **Storage:** clears are saved in `alertClears/{staffId}` = {sid, ids:{key:ISO}, at} through `alertClearStore`. Entries older than 400 days are pruned on each save. New rules: each person reads and writes only their own doc; admins and pnot ≥ 1 can read all.
- **Reminders:** `palKey(a)` = notification id, or `id@occurrence-date` for a repeating reminder (`palOccur`). A cleared reminder comes back the next time it repeats.
- **Admin view:** the Notifications list shows "✓ N of M marked done" for active items (`palDoneCount` over the audience).
- **Individual alerts:** these (staffAlerts) already had Done ✓ — unchanged.

## c163 — Notifications & Alerts page + left-nav badge
- **Page and nav:** new page `notifications` (nav item under My Homebase, `#nf-badge` count) built like Announcements. `canSeePage` lets everyone in.
- **Tabs:** All · Caseload · Intake · General (with counts) · ✓ Done & cleared · ↻ Refresh.
- **How it works:** the Needs-your-attention containers (`#home-alertlist` children) are **moved** onto the page by `nfAdopt` and moved back by `nfReturn`. `nfReturn` runs at the start of `showPage` (unless going to notifications) and of `renderHome`; `nfAfterHome` re-adopts if the page is open. Every existing loader, button and reply box keeps working with no duplicate ids.
- **Grouping and filtering:** CSS flex `order` groups the items under category headers, and `#nf-list[data-f]` filters by tab.
- **Categories (`data-cat` on each `.hs-alert`):**
  - staffAlerts → `nfCatOf(a)`: `a.cat`, else realm clinical/documentation/billing = caseload, everything else = general.
  - practice notifications → `a.cat` (default general).
  - `home-prospalert` and `home-ipalert` → intake.
  - everything else → general (`NF_DEF` + `nfTag`).
- **Category when sending:** the issuer picks a Category in Homebase Management → Notifications (`pa-cat`) and in Employee File → Send a notification (`sa-cat`, which follows the realm by default). Stored as `cat`.
- **Badge and refresh:** a MutationObserver on `#home-content` + `#nf-body` keeps `#nf-badge` current (red when anything is critical). `nfReload` re-runs all the alert loaders when the page opens, on Refresh, and every 5 min when off the home page.
- **Done & cleared:** staffAlerts marked done in the last 90 days, plus practice notices you cleared, with "Bring back" (`palUndo`).
- **My Homebase:** Needs your attention has "See all →".

## c164 — Intake Matching: "+N more" therapists expandable
- In the Intake Matching current-matches column, "+N more" used to be plain text, so the rest of the list couldn't be seen. It is now a button (`.itx-more`) that toggles `ITX.mall[prospectId]` to show every match, and changes to "Show fewer ▴" when expanded.
- The click uses `event.stopPropagation()` so it doesn't also act on the row.

## c165 — Matched clients stay on their tab until charted
- **Behaviour:** when Intake matches a client from any Intake Matching tab, the client stays on that tab, showing the "Chart & send" status, until Intake confirms the therapist is on the chart in Valant (`hb.charted`) or it is sent. Before this, every match jumped to Needs assignment → New.
- **How:** `itxReassign` saves `hb.mFrom = [tab, sub]` from `itxCat(itxPst(p))` before matching. A re-pick while still matched keeps the original `mFrom`.
- **Tab placement:** `itxCat` puts an uncharted `chart` prospect back on `mFrom`. Once charted, the old behaviour applies (assign/new until sent, then With therapist).
- **Status note:** the line now adds "(stays on this tab until it's charted)".

## c166 — Concerns weigh more; "Prefer not to treat" is a big penalty
- **Concerns weight:** in `itxScore`, the client-concerns check now carries 10 points instead of 7. The rubric is unchanged: full points at ≥ ¾ coverage, half for partial.
- **"Prefer not to treat" penalty:** if the therapist marked Prefer not to treat on the core profile item of any client concern, the final match % drops by `ITX_PNT_PEN` = 25. That usually puts them under the 75% line, so they drop out of the matches (Intake can still override). The detail line reads "⚠ Prefers not to treat <concern> — likely to kick it back (−25%)". `itxScore` also returns `pnt:true`.
- **Example (sample data):** the same therapist scores 93% with high experience in the concern and 56% when they prefer not to treat it.
- **Not changed:** `vpmScore` (therapist-side boards) already rules prefer-not-to-treat out entirely.

## c167 — My Team (reports to) vs My Supervisees (clinical)
- **Two pages, two permission areas** (Roles & permissions, nothing hard-coded):
  - **My Team** (`clin-leadership`, area `team`) = people whose **Reports To** names you. "Their site" adds everyone at your site; "Everyone" adds a team picker.
  - **My Supervisees** (`supervisees`, new area `supv`) = people whose **Clinical supervisor** (Supervisor field / manual overrides) names you. "Their site" adds everyone at your site who has a clinical supervisor.
  - Both pages share `renderClinLeadership`; `CL.mode` = 'team' | 'supv' picks the body (`clin-leadership-body` / `supervisees-body`) and the wording (`W`).
- **Scope:** `clScope(mode)` uses `clReportsOf(me)` for team and `superviseesOf(me._id)` for supv. Before this, both fields were merged into one list.
- **Default templates:**
  - CTM / CPM: team view:site + supv view:site
  - Clinical Supervisor: supv view:sup, team none
  - Leadership: both view:all
  - SLT / SA: everything
- **One-time migration:** `pv2Load` `teamSplitV1` takes My Team off the saved Clinical Supervisor template (if it was still the default view:sup and nobody changed it).
- **Old-roles fallback:** supv → clinical supervisors / CTMs / PMs / anyone with supervisees; team → CTMs / PMs / anyone with direct reports.
- **Not changed:** the 'sup' whose-data scope for other areas (cap, roster, rev…) still means clinical supervisees (`superviseesOf`).

## c168 — My Team overhaul (5 new sections) + My Supervisees icon
- **Icon:** My Supervisees nav icon is now 🎓 (no stethoscope).
- **Where the sections live:** `renderClinLeadership` (team mode only) adds `#cl-x` (`clxShell`), and `clxFill(R)` fills it after render. People = the rows on My Team.
  1. **Clinical hours by pay period (`clxHoursPaint`).** Dropdowns: Clinical hours vs goal / Attainment % / Session types × Whole team / one person.
     - Per-person hours come from `capActualPeriods`. The goal per pay period is `clxGoalPP` (raw day goals from `capGoalTables`).
     - Click a bar for the per-person report: hours, goal and attainment, or the session-type split.
     - Session types read `app_team_stats[pp][sid].cat` {ind,cpl,grp,oth} (hours). `ppuSaveTeamStats` now writes `cat` from byHead clin/100 via `hrgHeadCat`.
     - Earlier closed periods: a Super Admin uses "Rebuild from closed pay periods" (`kpiBackfill`).
  2. **Intake stats (`clxIntake`).** Attainment YTD, "needs +h/wk" (`capCompute`), taking clients, spots asking for (Clinical Profile), fit, and profile age, with a "Profile →" link (`ipOpenFor`).
  3. **Clients taken vs sent back** and 4. **Booking rate** (`clxMatch`). Both are last 90 days vs practice and come from `itcStats`.
     - Intake (vpp view) computes them live. Everyone else reads `prospects/_team` {at, prac, by:{sid:{sent,acc,dec,booked,took,book…}}}.
     - `prospectStore.saveStats` writes `_team` whenever Intake's visit saves stats; `prospectStore.teamStats()` reads it.
  5. **Missing information & overdue (`clxMissing`):**
     - `missingInfo(s)` (Employee File required fields)
     - unsigned current manual rounds (`signStore.rounds`/`roundSigs`, overdue in red)
     - Clinical Profile not set up / stale (`ipAge` ≥ `IP_STALE_DAYS`)
     - license lapsed / ≤60 days
     - clinician missing Gender
     - an "Employee File →" link (`capViewProfile`)
- **Rules:**
  - `prospects/_team` is readable by admin / old supervisor / `team` ≥ 1 / `supv` ≥ 1.
  - `libSignatures` is readable by `team` ≥ 1 / `supv` ≥ 1 / old supervisor.
  - `app_team_stats` read adds `supv` ≥ 1.

- **c168 follow-up (clearer sections):**
  - **Section styling:** each section is a `clxSec` card with a numbered, color-banded header: 1 navy hours · 2 teal intake · 3 orange matching · 4 aqua missing.
  - **Intake stats:** split into "From the Capacity Dashboard" (attainment; behind on hours = `capCompute.deficit` hrs + `deficitPerWeek` to catch up) vs "From the Clinical Profile" (taking new clients, spots), with a verdict column: covers the gap / short by N / behind but not taking clients.
  - **Missing & overdue:** shows summary counts, then one row per person with a few plain tags. Employee File gaps collapse to "N fields missing", with a "Which fields?" drop-down.

## c169 — My Team: own team only, office utilization, clearer table; Notifications categories as bands
- **Own team only:** My Team has no "All teams" view. `clScope()` wraps `clScope0()`: in team mode, whose-data "Everyone" now behaves like your site plus your direct reports (or direct reports only if you have no Team). My Supervisees still allows "Everyone".
- **Office utilization (section 4, `clxOffice`):**
  - Range: last closed pay period / last 3 / year to date.
  - Reserved = approved Office Bookings hours on those days (`obOn`; weekly bookings minus skipped days).
  - In person = `app_team_stats[pp][sid].inp`: credited hours of in-person sessions (`capLineDel`==='p', any site). `ppuSaveTeamStats` now writes `inp` (it awaits `capDelGuide`).
  - Shows % used with a bar and a verdict: <50% mostly unused, 50–79% partly used. Earlier periods: Super Admin "Rebuild from closed pay periods".
  - Missing information is now section 5.
- **People table:** column blocks are tinted and labelled — 📊 Capacity · 📝 Notes · 🚫 No-shows · 🪪 License · flags (`clPtCss`).
  - Fixed: when a person was in both "Your team" and "Reports to you", the first group showed "—" for their note numbers. Groups now share one row object per person.
- **Notifications & Alerts page:** Caseload / Intake / General headers are full-width colored bands (navy / teal / orange) with a count bubble. Each item has a matching colored rail on its left.

## c170 — My Team sections 2 & 3 simplified
- **Section 2 "Capacity vs. what they're asking Intake for":** one plain table — Therapist · Capacity YTD (x% under/over) · Hrs/wk to catch up (Capacity Dashboard, ≈ clients) · Asking Intake for (Clinical Profile spots; "Not taking (0)") · Under / over (spots − clients needed) · Avg time between profile updates · Profile →.
  - The average comes from the new `reqHist` (last 12 ISO dates, pushed by `ipSave` when requirements change or are confirmed, and by `ipHomeConfirm`). With fewer than 2 dates it shows "Last updated N days ago". `ipAvgUpd(p)` computes it.
- **Section 3 "Intake stats — last 90 days":** Therapist · Sent back % · Time to answer Intake (hrs) · Booking success % · Clients sent.
  - Rows for "Your team" and "Practice" sit at the bottom. Teal = better than the practice, orange = worse.
- **Headers:** plain, non-clickable-looking headers (`.clx-plain`); the group header bands were removed.
- **c170 also — Missing & overdue:**
  - **Profile overdue:** a Clinical Profile not set up, or whose new-client request hasn't been confirmed or updated within `IP_STALE_DAYS`, now counts as **overdue** (red, included in the overdue count). It gets a "Profile →" link.
  - **Clickable summary boxes:** overdue · Employee File gaps · profiles overdue · manuals to sign · licenses. Each box counts people; clicking one (`CLX_MF`) filters the rows to those people, and there is a "Show everyone" link to clear it.

## c171 — Coaching & check-in recommendations (replaces "Notifications by person" on My Team)
- **What it is:** `clxCoach(R)` runs after `clxFill` awaits all sections. It is one ranked list (first card, ★) of everyone behind on anything on the page, using these signals:
  - **From clRow flags:** capacity/tier review, unsigned or late notes, high no-shows, licenses. Leave and offboarding are excluded.
  - **Intake ask:** behind but not taking new clients, or asking for fewer clients than needed (`CLX.int`).
  - **Intake stats vs practice (`CLX.mS`):** sends back ≥ 15 pts more than the practice; answers slower than max(24h, 1.5× practice); booking ≥ 15 pts lower than the practice.
  - **Office:** uses less than 50% of reserved time (`CLX.off`).
  - **Overdue / missing:** overdue manuals and Clinical Profile (`CLX.miss`); 3 or more Employee File fields missing.
- **Ranking:** score = Σ sev². Each person shows a level (Check in this week / soon / Keep an eye on), their top item as the **Focus**, and the rest as "Also".
- **Supervisor note:** if the person isn't the viewer's clinical supervisee, their clinical supervisor is named ("loop them in"); otherwise it says "You're their clinical supervisor".
- **My Supervisees:** keeps the old Notifications by person card.

## c172 — Notifications management moved to the Notifications & Alerts page
- **Where it lives now:** the Homebase Control Panel "🔔 Notifications" section is removed (both permission systems). It now appears on Notifications & Alerts as the tab **📣 Send & manage** (`NF.view='manage'`, `#nf-manage`, `nfManagePaint` → `hbmRenderAlerts(el)`; that function now checks `el.isConnected` instead of `#hbm-sec`).
- **Who sees the tab (`nfCanManage`):**
  - new permissions: Practice notifications (`pnot`) Manage with whose-data = all, or Notifications to individuals (`snot`) Manage;
  - old roles: `issue-alerts` or `hbmCanContent`.
- **Old links:** `hbmGo('alerts')` now opens this tab, and `hbmRefresh` repaints it after a save, end or delete.

## c173 — Coaching list condensed and moved to the bottom of My Team
- **Placement:** `#clx-coach` is no longer in `clxShell`. `renderClinLeadership` appends it as the last thing on the page, after the people tables and footnote, then calls `clxFill`.
- **Layout:** one compact table with these columns:
  - a dot for urgency: red = this week, orange = soon, grey = keep an eye on
  - Therapist
  - Check in about: the top focus, with "+N more" (hover to see the rest)
  - Clinical supervisor: their name "· loop in", or "You"
  - a Capacity → / Employee File → link

## c174 — My Team: site / supervisees switch + Supervision provided
- My Team (team mode, scope level 'team') has a switch at the top: "See entire <Site> Team" vs "Just my supervisees".
  State `CL.tview` ('site'|'mine'), saved in localStorage `hb_myteam_scope`; `clTView()` / `clSetTView(v)`.
  "Just my supervisees" = `superviseesOf(me)` (Supervisor field names you, or the manual override), wherever they sit.
- New section 6 `clxSup()` "Supervision provided": supervisors mapped to the team (site staff with supervisees + the
  Supervisor of anyone on the page + you), or just you in "mine" view. Total hours YTD, sessions, avg per PP, last PP.
  Paid and unpaid are combined (the split stays on each person's Pay Period Snapshot). Coaching list is now section 7.
- Data: `ppuSaveTeamStats` writes `app_team_stats['sup_'+ppId][sid]={m:minutes,n:sessions}` from E.supProv (fallback:
  provider lines with supMins). `sup_` keys don't match kpiYearKeys / clxKey, so other readers ignore them.
- Older closed periods: a payroll manager opening My Team triggers one silent `kpiBackfill` (rebuilds from snapshots).
  Others fall back to `payStore.myStatements(sid)` summary.supProv where snapshot permission allows; gaps marked with *.
- No rules change (same kv doc).

## c175 — Office utilization: By person / By office + site-wide score
- `clxOffice` (My Team section 4) has a By person | By office switch (`CLX_OFF.view`) next to the period picker.
- Every approved booking in the chosen pay periods is counted (everyone, not just the team). Per person:
  use rate = min(1, in-person hrs ÷ reserved hrs). By office: used hrs = Σ booking hrs × booker's use rate
  (in-person hours aren't stored per room, so they're spread over the rooms a person booked by hours booked).
- Site-wide utilization tile (both views) = used ÷ booked across every office at the viewer's site (fallback:
  the site the team booked most). Rooms come from `obRooms(site)`; bookings for a room id no longer in the
  list show as "Office no longer listed (id)". Team % caps each person's in-person hours at their reserved hours.

## c176 — My Team view switch moved to the top
- The "Showing: 🏢 Entire <Site> Team · 👥 Just my supervisees" switch is now its own tinted bar at the very top of
  My Team (above the description), left-aligned, with bigger buttons, count badges and a shadow on the active one.
- My Team section 1 has a new view "Attainment over time (yearly goal)" (`CLX.metric='ytd'`, `clxCum(S)`): cumulative
  hours ÷ cumulative hours expected at the end of each pay period (ramp/leave-adjusted `capGoalTables(s).adj` at day
  (i+1)*14, same math as Insights → Attainment by site), team or one person vs the entire practice (dotted). Tiles:
  attainment through the selected PP, hours vs expected, yearly goal (capCompute annual; table fallback adj[364] —
  the goal table runs past year end, so never use adj[last]). Clicking a dot lists each person's cumulative numbers.
  The old per-PP view is now "Attainment % each pay period".

## c177 — My Team section headers bigger
- `.clx-sec` cards: 5px top border in the section accent, more spacing + shadow; `.clx-num` 48px circle (23px
  Montserrat); `.clx-st` 21px Montserrat title; header text block flexes (`.clx-sh>div:not(.r)`) so titles don't
  squeeze into 3 lines — the controls wrap below on narrower screens.
- Chart readability: "Attainment over time" labels only every 3rd point + the last + the selected one, all with a
  white halo; end labels "Team NN%" / "Practice NN%" at the right of each line (de-overlapped); the 100% text moved
  to the legend. Bar-value labels get a white halo too.
- Team ranking under the graph (`clxRank(M)`, follows the dropdown): everyone on the page ranked on the year-so-far
  measure — hours = avg credited hrs per pay period · ytd = attainment vs expected · att = % of pay periods at or
  above goal · types = credited hrs by type (stacked mix, ranked by total; from app_team_stats cats). Each row: bar
  (zoomed range so differences show; types from 0) with team-avg (teal) and practice-avg (gray) markers, value,
  ▲/▼ vs team and vs practice. Practice avg = mean over capClinicians(), cached per metric in CLX_PRAC (reset in clxFill).

## c178 — My Team graph: one simple results table underneath
- The ranking bars and the per-pay-period table under the graph are replaced by one calm results table (`clxRank(M)`,
  class `.clx-res`/`.clx-rt`), written for easy reading (neurodivergent-friendly): plain-language title + one-sentence
  meaning, Team average / Practice average chips, then Name · Result · "Compared with" where each comparison is an
  icon + words chip ("↑ Higher than team", "= Same as practice", "↓ Lower than team") — never color alone.
  "Same" = within 2 pts (%), 1 hr (avg hours) or 2% (total hours). Pay periods at goal show "17 of 24 (71%)".
  Session types shows Individual / Couples / Groups / Intake & other / Total. Click-a-bar hints removed from legends.

## c179 — results table: comparisons side by side with the reference value
- "Compared with" chips sit side by side (wrap on narrow screens) and end with the number they compare to, e.g.
  "↓ Lower than team (115%)" · "↑ Higher than practice (108%)". "Same" now only when the shown (rounded) numbers match.

## c180 — My Team is one page with tabs (My Supervisees folded in)
- My Team (`clin-leadership`) shows tabs for what the viewer may see (`clTabs()`): "📍 <Site> Team" = 'team'
  permission area (CTMs / CPMs), "👥 My supervisees" = 'supv' area (clinical supervisors see only their own
  supervisees — scope 'sup'; CTMs by their scope). `clSetTab(m)` sets CL.mode, remembered in localStorage
  `hb_myteam_tab`. Only the tabs a person has show; nobody with neither sees the page.
- Both tabs get the full set of sections (hours graph + results, intake, matching, offices, missing, supervision,
  coaching). The old My Supervisees "Notifications by person" card is retired (coaching list covers it).
- The separate My Supervisees page/nav is hidden; `showPage('supervisees')` redirects to My Team's supervisees tab.
- The c174 "Entire site / Just my supervisees" switch is gone (clTView() always 'site'); clxSupMode: "just you"
  when on the supervisees tab with scope 'sup'. Permission rows renamed: "My Team — site tab", "My Team — My
  supervisees tab". No rules change.

## c181 — site tab = the site only; My supervisees = your own supervisees anywhere
- Site tab (level 'team') no longer adds a "reports to you" group: only people whose Team is the viewer's site.
- `clScope('supv')` always returns {level:'sup', sups: superviseesOf(me)} when the viewer may see the tab and either
  has supervisees or has scope 'sup' (clinical supervisors) — CTMs / CPMs with no supervisees don't get the tab.
  The supv permission's site/all scope no longer widens the tab.

## c182 — Admin actions are the only way to change team/capacity; Month / Day / Year date boxes
- Employee File: removed the inline "📈 Change" (weekly capacity) and "🗓 Team history" buttons. Changes go through
  ⚙ Admin actions (Change capacity…, Team history…, Leave of absence…, Offboarding dates…, Edit record).
- Capacity Dashboard → ⚙ Capacity adjustments is now read-only (lists changes, leaves, offboarding) with an
  "Open Employee File →" button. Removing a capacity change: Admin actions → Change capacity… → Remove.
- Offboarding dates… is a dialog (`capAdjSetOffboard` → #offdlg, `capOffSave`, "Clear offboarding") instead of
  two prompt() boxes; the old prompt version is kept as capAdjSetOffboardOld (unused).
- Date boxes (`hbdUpgrade`, MutationObserver): every input[type=date] inside #capdlg, #licdlg, #lvdlg, #hbm-modal,
  #offdlg, #m-edit — plus Edit record's text date fields (ef-hire, ef-dob, ef-creddob, ef-liceff, ef-licexpalt,
  kept as M/D/YYYY) — becomes labeled Month / Day / Year boxes. The original input stays (hidden) with its id and
  handlers; .value gets a date only when the boxes make a real date (1900–2100, right number of days). change/input
  fire once, when focus leaves the boxes (dialogs that redraw on change no longer interrupt typing). A Save click
  in those dialogs is blocked with a message while a date box holds a half-typed / impossible date.
- capDateOf() now rejects years before 1900 — the "1926" came from a half-typed year (0026 → JS Date 1926).

## c183 — Employee File: ask one person to sign an existing document
- Non-Private Docs tab → new "Documents to sign" section (`pfLoadToSign(sid)`, above Signed documents): every
  document assigned to them (audience or individually) with status (To sign / Overdue / New version / ✓ Signed) and
  why they're asked. HR (Handbook & Manuals: Manage = polSA()) gets "＋ Ask them to sign a document" (`pfAskSignOpen`,
  also in ⚙ Admin actions → Files & records → "Ask to sign a document…"): pick from the live documents in
  Documents & sign-offs that need a signature and aren't already assigned, a Sign-by date and an optional note.
- Stored on the document: policies/{pid}.extra[sid] = {due, by, at, note}. `polAssigned` treats extra people as in
  the audience (their To-sign list, My Homebase, sign-off stats via polPeople/polAudPeople); `polDue` uses their own
  date unless they're also in the audience. Remove (only individual asks, before they sign): `pfAskSignRemove`.
  No rules change (policies write = hbm manage). Reference-only documents (sign:false) aren't offered.

## c184 — My Team: people table removed; one "Alerts & overdue items" list by type
- The per-person table (capacity · notes · no-shows · license · flags) is gone. Its flags now live in section 5,
  renamed "Alerts & overdue items": one row per TYPE (Overdue, Behind on capacity, Unsigned or late notes, High
  no-show rate, Licenses, Clinical Profile overdue, Manuals to sign, Employee File gaps, Leave/offboarding/new hires
  — FYI) with a people count; clicking a type (CLX_MF) opens who + the exact item + a link (Capacity / Profile /
  Employee File / Manuals). Types with something overdue get a red edge. Flags come from CLX.rows (= R, set in clxFill).

## c185 — Office utilization shows data for older pay periods; section 5 renamed
- Pay periods closed before c169 have no in-person hours (`inp`) in app_team_stats, so section 4 used to show only
  "In-person hours start with the next pay period that closes". Now: reservations always show (by person / by office);
  when in-person hours are missing a notice says so and % used shows "—". Someone with Payroll Processing (pvS('ppu',
  'manage')) opening My Team triggers ONE shared rebuild (`clxRebuildStats()` → kpiBackfill(true), CLX_RB) that adds
  in-person hours, session types and supervision hours to every closed period, then the sections repaint.
  Supervision provided uses the same shared rebuild.
- Section 5 title: "My Team’s Overdue Alerts and Tasks".
- Session types (section 1) use the same shared rebuild: payroll staff opening My Team with Session types selected
  fill in `cat` for older periods automatically, then the chart repaints. Everyone else sees a plain note that it
  fills in the next time someone with Payroll Processing access opens My Team (signed in as themselves — "See it as"
  uses the previewed person's permissions, so it won't rebuild).

## c186 — Intake Traffic Control / Intake Matching: Valant code search fixed
- The search was "sticky" (one letter, then focus lost): its oninput re-rendered with renderIntakeFinder() — which is
  async — and restored focus right away onto an input that was about to be replaced. Now `itxQInput(el,k)` debounces
  (350 ms) and `itxQGo(id,k)` awaits the render, then swaps the SAME live input back in (focus, caret and anything typed
  meanwhile kept; re-runs if more was typed). Same fix for the therapist-name search (itf-q, ITF) and Valant ID search
  (ips-q, IPS); `ifQObj(k)` maps 'ITX'|'ITF'|'IPS'.
- The Valant code box (`itxSearchHtml()`) is first in the toolbar (left), larger, navy border, 🔎 icon, uppercase,
  × to clear, Enter searches immediately.

## c187 — Intake: "Kicked back from Therapist" tab, archive timeline, duplicate codes, Psych I/II
- New Traffic Control / Intake Matching tab `kick` "Kicked back from Therapist" (between With therapist and Needs
  screening; 7 tabs now). itxCat 'back' → ['kick','unresp'|'decl'] (subs: Unresponsive · Declined by therapist).
  The old Needs assignment → "Kicked back prospects" sub-tab is gone. Rows there get two buttons instead of the
  Actions menu (`itxMenu` k==='back'): ↻ Reassign (itxDo 'find') and 🗄 Archive (`itxArchiveKick`).
- Archive → stage closed (archUnresp when unresponsive) → lands in Holding pattern / Archive → Archived / unresponsive,
  then `itxTimelineOpen(id)` shows a copyable plain-text outline (`itxTimelineText`): request, every status change
  (`itxHistEvents`, shared with the History panel), therapist workflow logs + notes (hb.notes), Intake notes
  (inNotes), oldest first — for Valant → chart → Outreach. Every archive path (Actions menu, Needs-Intake list) shows it.
- Duplicates: `itxDupsOf(p)` = any OTHER prospect with the same Valant code (codeFix||code), ANY stage incl. archive.
  "⚠ Possible duplicate" tag on the row (tooltip lists stage + request date of each), note in the status line,
  upload preview counts them (and marks each row's chk), and changing a code in Homebase (vppFixCode) asks first.
  itcDupOf/itcDupTag now use this (they used to only catch "archived as unresponsive").
- Psych I / Psych II tag (`itxCredTag`, from Title/Roles via itxCredOf) next to clinician names in match rows and
  Find another match — Psych I = bills incident to.
- Therapist Workflow intro text explains declined/unresponsive clients go to Intake's Kicked back list.

## c188 — Events page; documented conversations in Private Docs
- New page `events` (nav "📅 Events" under My Homebase, right after Notifications & Alerts): `renderEventsPage()` /
  `evpPaint()` over the SAME events as the My Homebase calendar (kv/app_events, HCAL, hcalExpand for repeats).
  Tabs Calendar (month grid with event names; click a day) · Upcoming (next 12 months, grouped by month) · Past (last
  2 years, newest first). Site filter for everyone (All sites or any site; default = your own site; practice-wide
  events always included) and a text search. Add / Edit / Delete / Skip date reuse hcalEdit / hcalDel / hcalSkipDate;
  hcalPaint repaints the Events page when it's open. The My Homebase calendar card is unchanged.
- Permission: the existing 'cal' area, renamed "Events — add, edit & delete": View = see events, Manage = add, edit,
  repeat, skip and delete (Events page + My Homebase calendar). PV_PAGE events → 'cal' view (everyone has it).
- Employee File → 🔒 Private Docs → new "🗣 Documented conversations" (`privConvHtml`, `privConvOpen/Save/Del/Copy`):
  date, type (CONV_TYPES), who was there, what was discussed, agreed next steps, follow-up date; edit, copy as text,
  delete. Stored in the same private collection: privateDocs/{id} {sid, kind:'conv', ...} (same Super Admin / Private
  docs access; files list filters kind!=='conv'). privDocsStore gains `set(id, rec)` for edits.

## c189 — Events page: events first, calendar small
- Events page now leads with big "ticket" cards (date stub — navy practice-wide / teal site — with a dashed tear line,
  title, time, location, description, flyer thumbnail, RSVP / repeat tags, "Details & RSVP →"). Tabs: Upcoming · Past.
- The month calendar is a small side panel (`evpMiniCal`) under the Site picker: dots on days with events; click a day
  to list just that day (EVP.sel, "Show all upcoming" to clear). On narrow screens the side panel moves above the list.

## c190 — Events page: smaller banners with a flyer preview
- Ticket cards are more compact (82px date stub, 16.5px title, description clamped to 2 lines, smaller buttons).
- Right edge of each card shows a preview (`evpPreview`): the event picture (e.img), else the first image or PDF
  attachment (e.files). PDFs render page 1 to a JPEG thumbnail with pdf.js (`evpThumbs`, cached in EVP_TH by path),
  marked "PDF"; clicking opens the file. The preview never makes the card taller (image is absolutely positioned).

## c190 — Events page: compact ticket banners with previews
- Event ticket cards are shorter. When an event has an image or PDF attachment, the card shows it as a thumbnail (`evpPreview` / `evpThumbs`, cache `EVP_TH`). PDFs render page 1 via pdf.js to JPEG; the image is `position:absolute` so it never stretches the card.

## c191 — Intake Traffic Control streamlined
- Upload area is one slim line: "⬆ Valant prospect export · Last upload…", a "How it works" `<details>` (description + Start over), and an "⬆ Upload file" button (`itxUploadHtml`).
- An "Intake workflow — pick a step" label (`.itx-wfl`) sits above `.itx-tabs`. Tabs are compact cards: count pill on top, short label below, colored left border (never color alone — label + count always shown).
- Short tab labels: 'All prospects', 'Holding / Archive'; the full label is in the title tooltip.
- Stats KPIs are collapsed into `<details class="itx-stats">` "📊 See stats"; open state kept in `ITX.statsOpen`.
- PHI strip and Intake Matching description shortened.

## c192 — Valant upload moved into the Traffic Control search bar
- The upload bar above the workflow tabs is gone. `itxUpBtnHtml()` renders "⬆ Upload Valant export" (with the last-upload date) next to "＋ Add a prospect by hand" in `.itx-bar` (same conditions: `vppCan('manage')`, not in My plate). Full last-upload details and "how it works" text are in its tooltip. Super Admin "Start over" sits at the end of that row.
- `itxUploadHtml()` now only shows the "ready to save" preview / error after a file is picked.
- Search box is capped at 330px so the row stays on one line; placeholder shortened to "Search Valant code".

## c193 — Documents to sign: recall, change & resend
- Rows HR sent individually (`extra[sid]`) and not yet signed — overdue or not — get **✏ Change & resend** and **↩ Recall** (under the status pill; the old "Remove" link is gone). Audience-wide rows have no per-person actions (change those in Documents & sign-offs).
- Recall (`pfAskSignRecall` → `pfAskSignRecallSave`): optional reason; removes `extra[sid]` and appends `{at,by,due,note,why}` to `policies/{pid}.recalled[sid]` (last 10) via `pfWithRecall`. Warns if they're also in the document's audience (it stays "To sign").
- Recalled documents list under "↩ Recalled · N" in Documents to sign (`pfRecalledHtml`) with **↻ Resend**.
- `pfAskSignOpen(sid, fromPid, mode)` — mode 'change' or 'resend' prefills document, sign-by (kept if not past, else +14 days) and note; title/button say "Send again". Picking a different document recalls the old one (why "Replaced with …"). `pfAskSignSave(sid, fromPid)` sets `extra[sid].sent` (2nd, 3rd time…), shown as "Sent again (2nd time)". Sign-by in the past is refused.
- Table is now 3 columns (Document with manual · category · version underneath, Why, Status + actions) so nothing scrolls sideways. Button CSS `.pf-sact` lives in `polCss()`.
- No rules change: `policies` writes already need Super Admin or Handbook & Manuals: Manage.

## c194 — Recall / Change & resend also for documents sent to a whole group
- Every unsigned row in Documents to sign now has ✏ Change & resend and ↩ Recall — including documents that reached the person through the audience (everyone / team / role).
- Recalling a group-sent document adds `policies/{pid}.excl[sid] = {at,by}`: `polAssigned()` returns false for that one person (checked after `extra`, so an individual resend wins); `polAudPeople()` skips them too. Everyone else in the audience is unaffected. The recall dialog says so.
- Resend / Change & resend sets `extra[sid]` (their own sign-by date + note) and clears `excl[sid]`. `polDue()` now uses `extra[sid].due` whenever it's set, even if they're also in the audience.
- Change & resend on a group-sent row counts as the 2nd send; the date defaults to their current sign-by date if not past.

## c195 — Uploads for Super Admins who aren't the named owner accounts (e.g. Nath)
- Cause: Firebase Storage rules here can't read Firestore (`firestore.get/exists` fail), so storage.rules only recognised the hard-coded accounts (will@, michael@, comms@). Also, since c130 the deploy command left out `storage`, so the c130 staffFiles fix may never have gone live.
- Fix — **custom claims**: new callable Cloud Function `syncMyClaims` (functions/index.js) reads the caller's OWN `userRoles/{email}`, `userPerms/{email}` and `permConfig/live` with admin rights and sets token claims `hbRole`, `hbSid`, `hbOn`, `hbLv` {npd, ceu, bulk, hbm, paper, pd → 1|2, only where the level covers everyone}. Permissions are still set only in Roles & permissions; claims just mirror them.
- App: `window.hbSyncClaims(force)` runs right after sign-in (not awaited) and refreshes the ID token when claims changed. `fileUpload()` retries once after a forced sync when Storage says `storage/unauthorized`. `fileStore.put` records `window.FILE_LAST_ERR`; `fileErrMsg()` gives a plain reason.
- storage.rules: `isAdmin()` = owners · claim superadmin · claim admin while old roles are in force. Private Docs: owners or claim superadmin or `pd` level. Policies: + `hbm` manage. Library: + `paper`/`hbm` manage. staffFiles unchanged (any practice account creates `doc_`/`ceu_` ids; Firestore decides who sees them).
- Employee File single upload: a refused Firestore save no longer says "Uploaded" (file removed, clear toast). Bulk upload: a refused save un-files the rows and lists them as failed. (`persistStaff()` returns false on refusal; `=== false` check keeps older callers working.)
- **Deploy now includes storage + functions:** `firebase deploy --only hosting,firestore:rules,firestore:indexes,storage,functions --project advance-intranet` (run `cd functions && npm install` first if node_modules is missing).

## c196 — Yearly capacity on the profile · revenue from average collected per CPT
- Employee File → Job & capacity → Capacity: "Yearly capacity (CAP_YEAR)" for anyone with a weekly capacity (`efYearlyCapText` on the profile, `efYearlyCapHtml` read-only in Edit record). Value = `capCompute(p).annual` (same as the Capacity Dashboard goal); when ramp / leave / capacity changes adjust it, the full-year figure (`capAnnualGoal`) is shown beside it.
- Projected Revenue now uses **average collected per CPT** from the Valant collections report: stored in Firestore `payrollConfig/cptCollected` = {asOf, file, rows:[{code,svc,units,total,avg}]} (payrollConfig rules: Super Admin / Insurance settings). NOT hard-coded in index.html (practice revenue; the page is public). Upload/update with "⬆ Upload collection averages (CSV)" on the Estimated revenue card (`insColFile` → preview modal with "Collections through" date → `insColSave`). Needs Insurance: Manage.
- `insColRateMap()`: code → CPT via `insCptOf` (so "V-90846" merges into 90846, weighted by units: total ÷ units). Blank code / PROBONO rows are kept but earn nothing. `rate = Object.assign({}, insRateMap(cat), insColRateMap())` — collections win, the Insurance Catalogue fills codes the report lacks (marked "(catalogue)" in the By CPT table). The card tag shows "Average collected per CPT · collections through MM/DD/YYYY".
- One unit = one counted appointment (groups: one per attendee), as before.

## c197 — Notify the person when a document is sent / resent to sign
- The Ask / Change & resend / Resend dialog (`pfAskSignOpen`) has "🔔 Notify {name}" (checked by default). On save, `pfSignNotify` adds a staffAlerts doc {kind:'docsign', pid, realm:'hr', cat:'general', level:'important', title "✍ Please sign “X”" or "✍ Sent again — please sign “X”", msg = note + where to sign + sign-by date, due}. It shows on their My Homebase / Notifications page like any notification.
- Earlier open docsign notifications for the same document (and the old document when switching) are marked done first (`pfSignNotifyClose`); recalling a document closes them too. `extra[sid].notifiedAt` → "🔔 Notified MM/DD/YYYY" under Why they're asked.
- `alertStore.docsignFor(sid)` queries sid + kind=='docsign' (equality only, no composite index).
- firestore.rules staffAlerts: Handbook & Manuals: Manage (`pvLv('hbm') >= 2`) can read / create / update / delete only `kind == 'docsign'` alerts — so HR doesn't need Notifications access to send these.

## c198 — Supervision for licensure (Psych I / II), supervisors' job-description hours, Supervisor Report
- Employee File tab "Job & capacity" renamed **Job Details** (profile, side nav, Edit record).
- Requirement (`supLicReq`): Psych I 1 hr/week, Psych II 2 hrs/week, half for part time (Capacity tier PART/FRAC; blank tier = full time), × 50 weeks (`SUP_LIC_WEEKS`). Level from `itxCredOf` (Roles/Title "Psychotherapist I/II"). Per-person overrides in Edit record → Job Details → Supervision: `Sup Req Weekly`, `Sup Req Weeks`. Prorated to the capacity year (`supYearFrac`: hire / term date and `_leaves`), and "expected so far" to the end of the last closed pay period.
- Supervisors (`supIsSupervisor`: has supervisees, or role/title Supervisor / Team Manager / CTM / Program Manager / CPM): `Sup JD Weekly` = supervision hrs/week per their job description (editable any time, same Edit record card). Profile card shows it plus supervisees' combined weekly need (⚠ if more than the JD).
- Profile: 🎓 Supervision card under Job Details (`supProfileCard`).
- Payroll Processing: a supervision row whose supervisee is Psych II coded SUP UNPAID (or Psych I coded SUP PAID) raises an Exceptions warning to recode in Valant before closing. Pay itself is unchanged: SUP PAID = 1 hr at FFS, SUP UNPAID = tracked.
- Closing a pay period now also writes `kv/app_team_stats['supr_'+ppId][sid] = {m, n, pm, um}` (supervision RECEIVED, from E.supRecv). Older periods: the report runs `kpiBackfill(true)` once for payroll staff.
- **Insights & Reports → 🎓 Supervisor Report** (`rcSupHtml`, tab 'supr'): supervisees (required/wk, this year prorated, expected so far, received so far with paid/unpaid split, status On track ≥ 90% / Behind, code-mismatch note) and supervisors (JD hrs/wk, supervisees, their need, expected, provided, status). Site + "Needs attention" filters, CSV.
- New permission area **`supr` "Supervisor Report"** (whose data: own / supervisees / site / all). Super Admins see it; grant it to CTMs / CPMs / supervisors in Roles & permissions. firestore.rules: `kv/app_team_stats` readable with `pvLv('supr') >= 1`.

## c199 — Supervisor Report: supply & demand (open slots)
- Report heading is now "Supervision analysis". New first section **Supervision demand vs open slots** (`rcSupDemand(act)`), all in hours per week:
  - Demand = every Psych I / II's weekly requirement (`supLicReq().weekly`); split out "no clinical supervisor" (not in any active supervisor's `superviseesOf`).
  - Supply = supervisors' job-description hrs/wk (`Sup JD Weekly`); Assigned = their current supervisees' need; Open = max(0, JD − assigned); Over = assigned beyond JD.
  - Net = open − unassigned need (short / to spare). "Room for" converts open hours to Psych II FT (2 hrs) or Psych I FT (1 hr).
  - By-site table (supervisees at their site, supervisors at theirs) with status: Short · Set job description hours · Covered from other sites · Full · Room for N hrs/wk; plus a "Needs a clinical supervisor" list.
- Supervisors table: new "Open hrs/week" column; CSV adds "Open hrs/week".
- Fix: the Edit record **Supervision** card was marked clinical-only, so non-clinical supervisors (e.g. a Clinical Program Manager) couldn't enter their job-description hours. Now `clinical: !supIsSupervisor(p)` — supervisors always see it.
- Job Details sections are clearly separated: each card gets `sec-job` / `sec-capacity` / `sec-supervision` (navy / teal / orange header band, larger title, shadow, more space) and a one-line description (`EFB_DESC`) — on the profile (`pfbCard`) and in Edit record.
- Roster table: Title cell shows a "Psych I" (teal outline) / "Psych II" (navy) label from `supLicLevel`.

## c200 — Roster Title column
- Title column shows only "Psych I" / "Psych II" for psychotherapists (`rosterTitleCell`, from `supLicLevel`), otherwise the job title (e.g. Billing Specialist).
- Layout ideas for a denser roster were shared as a separate mockup (Claude outputs/homebase-roster-options.html — Option A compact table: person + Psych/title, team & status, clinical supervisor, capacity with attainment bar, license expiry chip + tenure, contact icons; Option B cards grouped by team). Not in index.html until one is chosen.

## c201 — Roster: at-a-glance employment & job table
- Roster table rebuilt with grouped column headings (`.rost-t`, colour bands like Job Details): **Person** (avatar, name, pronouns + missing-items flag under the name) · **💼 Job** (Title / role = Psych I / II or job title, plus "Also: other roles"; Site; Clinical supervisor; Reports to) · **🗓 Employment** (Status; Start date with tenure and employment type = capacity tier label) · **📞 Contact** (Google Voice phone as a tel: link + APP email as mailto:, truncated with tooltip) · ✏ edit icon.
- Capacity, weekly hours, format and license columns removed from the roster (capacity lives on Job Details; license on Credentialing). Sorting still uses `srt('roster', field)`; colspans now 9.
- Layout: `table-layout:fixed` with a `<colgroup>` of % widths and `min-width:780px` so it fits the zoomed page without sideways scrolling; pills wrap whole words only.
- Helpers: `rosterOtherRoles`, `rosterStartCell`, `rosterTitleCell`.
- The c200 mockup (homebase-roster-options.html, cards / compact table) is superseded — the user chose a grouped table without capacity.
- **Super Admin roster CSV** (`rosterCsv`, button "⬇ Download CSV" `#roster-csv-btn`, shown only when `isSuperAdminView()`): every employment-profile field on the staff records for the people currently shown (search / filters apply, via `ROSTER_ROWS`), plus Psych level, site name, start date (US) and tenure. Excludes any "_" field (Employee File documents, CEUs, signed docs, capacity history, leaves, photos) and any password field. File: homebase_roster_YYYY-MM-DD.csv.

## c202 — Roster: simpler, condensed
- License shown right after the name (`.rost-lic`, e.g. "Alex Rivera LICSW"); pronouns and "N missing" (plain red link that opens the missing-items list) on a small line under it.
- No coloured pills: Psych I / II as bold navy text, site as plain text (no " Team"), status as text with a small dot (green Active, orange Leave / Off Boarding), "No phone" / "No email" in grey. Group headings are plain words with a thin coloured underline. Rows tighter (6px), light zebra striping.
- Column widths rebalanced (Name 21.5%); no mid-word breaks.
- **PTO allowance** (staff field `PTO Allowance`, free text e.g. "2 weeks per year (10 days)"): Edit record → Job Details → Job (`ef-pto`); shown on the profile Job card (people who can see private details see "Not set" when empty); included in the Super Admin roster CSV right after Term Date. Not yet tied to the offer letter's PTO line or to leave tracking.

## c203 — Sweep of the Dec 15 work (c195–c202)
- Checked: no duplicate top-level functions; every nav page + every Insights & Reports tab + the Employee File tabs open with no script errors as Super Admin and as a therapist (preview); 15/15 flows pass; therapists don't see the roster CSV button or the Supervisor Report.
- Removed dead `pfAskSignRemove` (the old "Remove" link was replaced by Recall in c193).
- Roster sort by Start date now sorts by the real hire date (`capHireDate` → ISO) instead of the raw text, so mixed date formats order correctly.
- Deploy reminder: since c195 the deploy must include `storage` and `functions` (syncMyClaims) — `firebase deploy --only hosting,firestore:rules,firestore:indexes,storage,functions --project advance-intranet` (run `cd functions && npm install` first). After deploying, upload the CPT collections CSV on Projected Revenue, grant "Supervisor Report" in Roles & permissions, and fill supervisors' job-description hours.
- Claude outputs/homebase-roster-options.html (c200 mockup) is obsolete and can be deleted.

## c204 — Supervision & allowances edited right on the profile (new rules)
- One **🎓 Supervision** card on Employee File → Job Details, edited in place (Employee File: Manage). Replaces the c198 card, the Edit record "Supervision" section and the old "Supervisees" panel (`supervisorPanelHtml` is no longer shown; `#m-supervisees` is empty).
  - **Supervision they need** (Psych I / II): defaults by Capacity tier — Psych I FTE (Salary/Full Time) 4 hrs/week, PTE (Part Time) 2 hrs/month, unpaid; Psych II half (2 hrs/week · 1 hr/month), paid at FFS; Fractional none; blank tier = "set the capacity tier". 48-week cycle (`SUP_LIC_WEEKS=48`); monthly → weekly equivalent × 12 ÷ 52. Override any time: `Sup Need Hrs` + `Sup Need Per` (week|month), "Use default" clears.
  - **Supervision they give** (anyone with supervisees, a Supervisor/CTM/CPM role, a capacity set, or Psych II): capacity `Sup Give Weekly` (hrs/week), current supervisees with Remove, "Add supervisee" picker. Designating = setting the supervisee's **Clinical supervisor** (`Supervisor`) field (single source of truth); any hand-set Roles supervisee lists (`SUPERVISEE_OVERRIDES`) are kept in step.
- **💵 Allowances** card (visible to people who can see private details, the person, or Employee File managers; editable by Employee File: Manage):
  - Paid time & admin: Psych I / II FTE 4 hrs/month, PTE 2 hrs/month at $25/hr (`SUP_ADMIN_RATE`), fractional none; override `Admin Allow Hrs`.
  - Training & professional expense reimbursement (all departments, not mileage): FTE $1,000, PTE $500 per calendar year, fractional none; override `Training Allow`; used this year `Training Used` = "YYYY:amount" (a different year counts as 0 → resets every Jan 1).
- `supSaveFields` (one save path, reverts on a refused save) → `supRefresh` rebuilds the profile (`openRoster` without a history push) and returns to Job Details at the same scroll position.
- One-time clean-up (`supCleanupOld`, first roster render by a Super Admin): deletes the c198 test fields `Sup Req Weekly`, `Sup Req Weeks`, `Sup JD Weekly` from every staff record. Clinical supervisor assignments are NOT touched.
- Supervisor Report uses the new rules (labels like "2 hrs/month", "Capacity not set"; Room for: Psych II FT 2 hrs/week, Psych I FT 4).

## c205 — Supervision in Edit record too; clinical supervisors count as clinical
- Edit record gets a **🎓 Supervision & allowances** tab (EFB_TABS 's') with the same cards as the profile; changes there save straight away and redraw only the card (`.sup-host` + `supRedrawHosts`), so the form and its unsaved edits stay put. Profile saves redraw the card the same way (no page rebuild).
- Inputs are read from the card that was clicked (`supVal(id, el)`), because the profile stays in the page under Edit record and the ids exist twice.
- Edit record nav note: "Training, documents and other records are on the profile — Cancel to go back."
- `isClinicianRec` also counts the Psychotherapist / Clinical Supervisor / Interim Hourly Supervisor role or title — a clinical supervisor with no license or capacity entered yet was being treated as non-clinical (capacity, licensure and credentialing hidden).

## c208 — "Insurance Panels" nav item renamed "Credentialing"
- Nav button `nav-insurances` label → **Credentialing**; page heading "🏥 Credentialing · Insurance panels"; PAGE_META gets `insurances` (the top bar used to show the raw id "insurances"). Page id, permissions (`cap`) and data unchanged.
- Note: c206/c207 (Supervision Details tab, PTO & Paid Time, Reimbursements, upload destinations incl. Private Docs, monthly supervision defaults) are built in the preview only, waiting for approval — patch scripts p76, p77, p77b, p78, p79, p80, p81 apply them to index.html.

## c214–c215 (Dec 21 2026) — Payroll Analysis report, new homepage layout, seasonal snow
- **💵 Payroll Analysis** (Insights & Reports tab `RC.tab='pya'`; `rcPyaHtml`, `pyaLoad`, `pyaEmpRow`, `pyaCsv`). Non-clinical pay only — FFS-paid items are left out because Homebase has no FFS rates. Columns: Meetings (Consultation Group / Team Meetings, $25/hr), Paid admin time (Group Admin Time $25/hr + admin pay adjustments `adjAdminC` + admin hours adjustments in `mtg.flatC` not in items), Evening / Weekend differential (split from ledger lines with `diff`: Sat/Sun = weekend), Over-goal bonus `bonusC`, Anniversary bonus `anniv.c` (+ people with no Valant rows via `ppuAnnivFor`), Other bonuses `adjBonusC`, Other adjustments `adjProfC + adjExpC`. FFS-rate meetings are only noted in hours. Group, supervision, no-show and add-on pay count as clinical → not included.
  - Year picker; tiles; by pay period table with year total; by person (whole year or one pay period, name search); CSV for both.
  - Data: closed Payroll Processing periods (`payrollPeriods/ppu_*`, latest snapshot) → cache **kv/app_pay_analysis** `{v:1,pps:{ppId:{v,label,start,end,at,rows:{sid:{…cents/mins}}}}}`. Rebuilt for missing/new versions whenever someone who can read snapshots (Super Admin / Payroll Processing View+) opens the report; ↻ Refresh forces a rebuild. Others with the permission read the cache only (no access to full snapshots).
  - Permission **'pya' Payroll Analysis** (none/view/manage, practice-wide) in Roles & permissions; Super Admin always. firestore.rules: kv `app_pay_analysis` read = Super Admin / pya ≥ 1 / ppu ≥ 1; write = Super Admin / ppu Manage (kvArea 'ppu'); excluded from the everyone-read and admin-write branches.
  - Preview only: `window.pyaPreviewSource` builds sample periods from the sample Pay Period Snapshots.
- **Homepage layout** ("Option 2 · Modern", module `hoBuild`, IIFE after `renderHome`; `renderHome` is wrapped to call it). renderHome still renders every card and its loaders; hoBuild moves the cards into: greeting + slim Emergency & safety / Call 911 button; one **Your site** panel (team name, weather `#hm-wx` moved into its header, address + Map, Site info, team leads, teammates — moved from the site card); **Needs your attention** rebuilt from the `.hs-alert` items into groups Urgent / To sign / Clients & intake / Other to-dos (`<details>`, open state kept in `HO.gopen`; re-render skipped when the item list is unchanged so groups never close on their own; rows click the item's own action, Respond/Done items open Notifications); Announcements; **At a glance** (Capacity, Intake profile, Office this week — every row clickable); Upcoming events (4); Suggestion box folded. Capacity card and month calendar stay in hidden `#ho-hold` (cleared each build → no duplicate ids). A MutationObserver on the held alerts / intake / site cards refreshes attention + glance as async loaders finish. Styles scoped to `#home-content.ho-mod` (system font, grey-blue page #dfe4ec, white cards with tinted header bars and icon squares, SVG line icons `ICO()`).
- **Seasonal snow** `seasonalSnow()` / `SEASONAL=[{key:'snow',from:'12-21',to:'12-31'}]` (every year, MM-DD inclusive; windows may wrap New Year). 16 faint ❄ in `nav.sidebar` (`#hb-snow`, pointer-events none, aria-hidden), off with prefers-reduced-motion.

## c216–c218 (Dec 21 2026) — APP News and Updates, About Homebase, on-page posting
- **Announcements → "APP News and Updates"** (page header, PAGE_META, home card "APP News & Updates", Control Panel section, permission label 'news'). Home layout `grab()` matches /Announcements|News &/.
- **Photos:** image attachments (png/jpg/gif/webp/avif) on a post are its pictures, first = cover (`newsImgsOf`, `newsCover`, `newsImgTag` with `data-npath`, URLs filled async by `newsImgFill()` via `fileStore.url`, cached in `NEWS_IMG`). PDF-only post → "📄 Flyer attached" tile; no attachments → brand gradient tile with the type. Home card (`homeNewsHtml`): newest post large (16:8 cover, type/date/author, 2-line excerpt) + next three as picture cards; NEW/Unread/Pinned badges on the pictures. Page posts: `newsGalleryHtml` under the title (first large, rest 3-up, click = full size). CSS `newsPhotoCss()`.
- **Sidebar tagline** is just "Let’s Work Together" (normal case).
- **About Homebase**: sidebar link `#nav-about` above Sign out → `hbAboutOpen()` dialog (Esc / ✕ / backdrop closes; max-height adjusted for body zoom). Wording lives in `hbAboutHtml()`: what it is, why we built it, proprietary to APP, stored in APP’s Google Workspace / Google cloud with @advancepsychotherapy.org sign-in, no client information ever (Valant codes only), Suggestion box, © current year. Deliberately no HIPAA claim and no names/dates.
- **Posting on the APP News and Updates page** (c218): `newsCanManage()` = permission **'news' at Manage** (Roles & permissions; legacy fallback Manage Homebase) — no Super-Admin-only check in the UI (Super Admin gets it through its template like every area). Managers see a "You can post here" bar with **+ New post**, extra tabs **🗓 Scheduled** (`newsScheduled`, publish date after today) and **📝 Drafts** (`newsDrafts`, `draft:true`), and on every post a bar (`newsAdminBar`): Edit · Pin/Unpin · Delete, or ▶ Publish now for drafts/scheduled. Editor (`hbmNewsEdit`, shared with the Control Panel): "Publish on" today = now / later = scheduled; **Save as draft**; photo/flyer guidance. `newsPublished()` excludes drafts. Saves/deletes repaint the page and home card (`newsRepaint`).
- **Post types on the page** (c219): managers get **🏷 Edit types** next to + New post (`ANN.types`), opening the same editor as the Control Panel (`newsTypesHtml`): rename, add, delete, reorder, and a **label color** per type (`c`: navy/teal/orange/green/purple/rose/gray — `NEWS_TYPE_COLORS`, live preview tag). `newsTypeTag` and the no-photo tile use the type's color. Saved to kv/app_news_types (news Manage). Ids never change, so renaming keeps posts.
- **Menu tidy-up** (c220): Clinical Profile for Intake moved from My Homebase to **Clinical Corner** (after Client Intake) with a new icon 🧭 (Client Management keeps 🗂️). **`NAV_PAUSED`** = Client Management, Discharge & Transfer, eCANS, Therapy Thrive — hidden from the menu for everyone except Super Admins (checked in `applyRoleVisibility`; remove an id to bring a page back). Pages still open by direct link for people who can see them.

## c221 (Dec 21 2026) — supervision, PTO, reimbursements and Private Docs (previewed c206–c213, now live)
- **Clinical supervisors**: `supIsClinSup` = Clinical Supervisor / CTM / CPM role; ticking CTM or CPM in Roles auto-ticks Clinical Supervisor (`[data-roles-group]`). `supIsSupervisor` = `supIsClinSup`.
- **Supervision rules are monthly**: Psych I FTE 4 hrs/month, PTE 2 hrs/month (unpaid); Psych II FTE up to 2 hrs/month, PTE 1 hr/month (paid at FFS). Fractional: none. `supEmp` infers FTE/PTE from weekly capacity when the tier is blank (≥20 → FTE, >0 → PTE; `supEmpAssumed`, `supEmpLabel`). Overrides default to per month. Reports (Supervisor Report, room-for) use monthly rates; the supervisor card shows need per month plus the weekly equivalent.
- **"Supervision Provider Hours"** replaces "capacity / job description" wording everywhere (profile, Supervisor Report column "Provider hours", statuses, CSV).
- **Profile tab 🎓 Supervision Details** (`supd`, `supTabShow`, with a missing-supervisor count): host cards **Supervision Received** (`supRecvSupRow`: Clinical supervisor dropdown of clinical supervisors → `supSetSupervisor`; licensure needs; static rule table `supRuleTable` with the person's cell highlighted) and **Supervision Provider Details** (clinical supervisors only). The Clinical supervisor field moved out of Job Details (`pfM`) and Edit record (`ef-sup`); Edit record's tab is "🎓 Supervision Details" with both hosts.
- **🌴 PTO & Paid Time** tab (`ptoPanelHtml`, shown when pay details are visible: privdet view / self / roster manage): PTO = weekly capacity × 2 hours per year, with a number override **PTO Hours** (`ptoSave` validates); text says it's calculated by that formula and PTO is tracked in Paychex. YTD meeting/admin pay from the person's Pay Period Snapshots (`ptoYtdLoad`). The old "PTO Allowance" row is gone (Job card + Edit record); roster CSV uses PTO Hours.
- **🧾 Reimbursements** tab (`reimbPanelHtml`): yearly allowance progress bar (`reimbBar`: used of allowance, % used, resets Jan 1 next year). Note: reimbursements will be submitted in Homebase starting 2027 (mileage tab later).
- **Private Docs destinations for uploads** (Nath): `docPrivOK` (Super Admin), `docDestOptions(cur,mode)` grouped "File into" (Non-Private Docs / Credentialing / Training & CEU (bulk only) / Comp & Benes / 🔒 Private Docs with `PRIV_CATS`), `docPrivUpload` → privateDocs/{sid}/{fileId}/{name} + privDocsStore. Bulk uploader (`ceuUpFileAll`) and the chart's `handleFileUpload` both handle `priv:` destinations; errors use `fileErrMsg`. "Where files can go" text mentions Private Docs.
- **c222 supervision received amounts** (Michael, Dec 21): per month — Psych I full time 4, part time 2, **fractional 1**; Psych II full time 2, part time 1, **fractional 1**. Year length by level `supLicWeeks(lvl)`: **Psych I 50 weeks, Psych II 46 weeks**. Yearly = monthly × 12 ÷ 52 × weeks (e.g. FT Psych I ≈ 46.2, FT Psych II ≈ 21.2), prorated for start/leave/end (`supYearFrac`). Rule table has a Fractional column; Supervisor Report note updated. `SUP_LIC_WEEKS` (48) is now only used for supervisors' Supervision Provider Hours. Assumed formula (monthly × 12 ÷ 52 × weeks) — flagged to Michael for confirmation.
- **c223 Payroll Analysis — admin time broken out** (Michael): columns now **Paid meetings** (Consultation Group / Team Meetings $25/hr, `mtgC/mtgM`), **Group prep & admin** (Group Admin Time $25/hr, `gaC/gaM`), **Other admin pay** (admin pay adjustments: hours × $25 in `mtg.flatC` not in items + `adjAdminC`, `aaC/aaM`), then differentials, bonuses, other adj. New section **🕒 Meeting & admin time by type** (every Meeting & Admin Time type label: paid at, hours, people, $; FFS-rate meetings show hours only) for the year or the pay period picked under By person, with its own CSV. Row builder `pyaBlank`/`pyaEmpRow` keep `types:{label:{m,c,pay}}`; `pyaAdd`/`pyaSum` merge them. Cache bumped to **kv/app_pay_analysis v:2** — rebuilt the next time a Super Admin / Payroll Processing viewer opens the report.
- Supervision answer (Dec 21): Psych I 50-week year, Psych II 46-week year — confirmed (already in c222).

## c224 (Dec 21 2026) — Employee profile options + file upload access check
- **Why Nath (Super Admin) can't upload Private Docs but Michael can:** Storage rules can't read Firestore, so `privateDocs/**` create = hardcoded Will/Michael **or** the sign-in token claim `hbRole=='superadmin'` (or `hbLv.pd>=2`). Those claims come from the `syncMyClaims` Cloud Function, which copies `userRoles/{sign-in email}.role` (written by `syncUserRoles` from the Roster email + ROLE_MAP) onto the token. Any break in that chain — functions not deployed, Roster email ≠ Google sign-in email, userRoles role not 'superadmin', Private Docs Manage not "whose data = all" — refuses her upload while Michael passes on his hardcoded email.
- **🔎 Check file upload access** (Control Panel → 👤 Employee profile options): `empAccessCheck()` → `window.hbAccessCheck()` (Firebase module) runs as the signed-in person: syncMyClaims result/error, token claims, their userRoles doc, and two real test uploads (privateDocs/_check/… and staffFiles/_check/doc_…, deleted afterwards when allowed). Shows ✅/⛔ rows with plain-words fixes and a "Copy the details" button. Upload refusals now point here (`fileErrMsg`).
- **👤 Employee profile options** section (People & access; `C('pd')` or Super Admin; legacy: Super Admin): **Private Docs** settings in kv/app_emp_opts `{priv:{cats:[{id,l}],def,help,reqDate,reqNote}}` — rename/add/delete/reorder categories (ids fixed; unknown ids fall back to the built-in labels), category picked first, note under the upload button, require a document date (default on), require a short note. `privCats()` replaces `PRIV_CATS` in the Private Docs tab, the bulk uploader and chart "File into" menus; `empOptsLoad()` runs at boot and before the Private Docs tab renders. Who can see/upload stays in Roles & permissions → Private Docs. firestore.rules: kvArea 'app_emp_opts' → 'pd' (practice-wide, needs whose data = all).

## c225 (Dec 21 2026) — Capacity Dashboard: hours by pay period + year to date
- New chart View **"Clinical hours by pay period + year to date"** (`hrs`; clinician view and Entire practice view): navy bars = clinical hours each pay period with the hours printed on the bar, orange tick = that pay period's goal, teal line = running year-to-date total (right-hand scale), dashed = goal to date. Bold line above the chart: "Year to date: X clinical hrs · Y% of goal to date (Z)". Built from `capPeriodRows` (closed pay periods only). Click a pay period → its snapshot (`capPPAsk`).
- Hover label for this view is drawn inside the SVG right above the bar (`capHrsTip`, group `#cap-hrs-tip`), clamped to the chart edges — never off to the side.
- Generic chart tooltip (`.cdx-tip`, other views + practice charts) now divides by the body CSS zoom (1.35) and flips to the left of the pointer near the right edge, wrapping at 340px. That zoom mismatch is what pushed tooltips off to the side.
- **Pay period table** tab: new shaded columns **Year to date** (running hours), **YTD goal** and **YTD %** through each pay period; table min-width 820px (scrolls sideways on narrow screens).

## c226 (Dec 21 2026) — My Team: 🏢 Entire practice tab
- Third tab on My Team (`CL.mode='prac'`, `clTabs` = team · supv · prac): the same report as the site tab (people, attainment, behind, notes after 24 hrs, no-shows, licenses, leave/offboarding/new, clinical hours by pay period, overdue alerts & tasks…) for **everyone at every site**, with the View picker to narrow to one site. Reuses the practice-wide (`level:'all'`) path via `clPracScope()`.
- New permission **'teamprac' "My Team — Entire practice tab"** in Roles & permissions (turn it on per role or per person); legacy setup: Admins. firestore.rules: `pvLv('teamprac') >= 1` added to kv app_team_stats, libSignatures read and prospects/_team (the same data the site tab reads).

## c227 (Dec 21 2026) — Intake Traffic Control → Therapist Profile Status
- New tab **Therapist Profile Status** (`IF_TAB='pstat'`, `ipstTab`, traffic mode only; tab subtitle shows "N overdue · M not set up"). Built from `IF_DATA` with `ipstRows`: days since the last New Client Request update/confirmation (`ipAge`), due date = last + `IP_STALE_DAYS` (5), overdue = age ≥ 5 ("Due today" at 5, then N days overdue; red after 14), never set up, missing info (`ipMissing`), new profile questions (`ipcNewFor`).
- Tiles (therapists · up to date · overdue · never set up · missing info · average days since update), filter chips, site picker, name search, CSV. Table sorted most overdue first: therapist (+ site), status, **timeline bar** (green = the 5-day window, amber/red = time past due, navy tick = due date, "last → due" dates), request status, still needed, last reminded, Open profile / 🔔 Remind.
- **Reminders**: staffAlerts `kind:'ipremind'` (realm intake, important) — shows in the therapist's Notifications / My Homebase; "Remind everyone overdue" sends to all overdue + not set up (current site filter). Last-reminded dates in kv/app_ip_reminders `{sid: ISO}`. firestore.rules: staffAlerts create for `ipremind` by Valant Prospect Pool View+ or Clinical Profile Manage; kv app_ip_reminders write by the same.
- **c228** My Team → "Clinical hours by pay period" results table (`clxRank`): each row ends with a **📈 Capacity Dashboard →** button (`rosterViewCapacity(sid)`) that opens that person's Capacity Dashboard detail.
- **c229 fix — Payroll Processing → Meeting & Admin Time: manual payroll entries can be removed.** Manual entries added on the Adjustments tab (`padjAdd`, kind 'mtg') live on the pay period (`payrollPeriods/ppu_*.adj`), not in the `meetings` collection, but the master list showed them with Adjust / Remove wired to `mtgStore` — so Remove failed and Adjust said "not found". Rows with `src==='adjustment'` now show "Payroll adjustment" and a **Remove** that calls `padjDel(id)`; `ppuMtgDel` also routes adjustment ids to `padjDel`. To change one, remove it and add it again on the Adjustments tab. Closed periods say to reopen first.
- **c230 Payroll Processing — supervision coding mismatches are now errors to fix** (were "notes to look over (won't stop closing)"). "Psych II supervision coded SUP UNPAID" / "Psych I supervision coded SUP PAID" are `block` exceptions (count toward `R.blocking`, add to the employee's flags) unless the row's correction has `supOk`. In "problems to fix" each one has **Recode as SUP PAID / SUP UNPAID** (one click, `ppuCorrect(key,'sup1'|'sup0')` → correction `code` = the Service Code Workbook row whose heading is Paid / Unpaid Supervision, reason required) and **Keep as coded…** (`supok`, reason required). The employee drill-down → Appointments also has **→ SUP PAID / → SUP UNPAID** on every supervision row next to Code… / Exclude…. Corrections are kept with the period's audit and the closed snapshot.
- **c231 Payroll Processing drill-down → ✏️ Edit… on every appointment row** (`ppuRowEdit` / `ppuRowEditSave`): change the Valant code (datalist from the Service Code Workbook), clinical hours (credit), FFS hours paid, differential (automatic / yes / no) and add'l clinical comp $; reason required; optional "apply to all of this person's rows coded X". Stored on the row's correction: `code`, `clinOv`, `ffsOv` (hours), `diffOv` ('y'|'n'), `addOv` (cents). `ppuCompute` applies them after the code rules (adjusting E.clin, the row's heading total / paid no-shows, E.diff, E.addC/addN) and marks the row "edited" (hover shows what and why). "↺ Undo my edits on this row" clears them. Saved with the period's corrections + audit and frozen into the closed snapshot.
- **c232 Paychex CSV = Nath's Paychex entry, FFS therapists only.** `ppuPaychexCsv` now writes exactly: Employee · FFS Hours (sessions) · Bonus $ · Admin Hours · Groups Hours · Paid No Shows Hours · Paid Supervision Hours · Admin: Meetings at FFS Hours · Supervision: Interim Provided Hours (1.25× FFS). Sources (`ppuPaychexRows`): ffs, bonus (diff + over-threshold + anniversary + bonus adjustments, "$0.00" format), adminFlatH ($25/hr hours only), groups (FFS hrs from group codes, 2 decimals), pns, supValant (SUP PAID received — interim is its own column now), adminFfsH, interimH. Hours written as plain numbers (41.5, 31.25). Rows with nothing to enter are skipped. UTF-8 BOM so Excel shows "×".
- `ppuPaychexFfsOnly(r)`: leaves out non-clinical staff, salaried (Employee Category SAL… or Capacity Tier SAL) and leadership (Senior Leadership, Program Manager, Clinical Program Manager, Clinical Team Manager, titles with director / chief / CEO / COO / program or team manager). Unlinked providers stay in. The Paychex entry report modal shows the same columns/filter and lists who was left out. Dollar-only items dropped from the CSV: admin $ / CANS add'l comp $, per-participant group $, professional & expense reimbursements (still on the Employees table and drill-down).
- **c233 fix — interim supervision was double-counted in the Paychex CSV.** "Supervision: Interim Provided Hours" added the hours an Interim Hourly Supervisor logs on Meeting & Admin Time (type "Interim Supervision Hours provided") **plus** their supervision rows in Valant (`supProv.intMins`) — the same sessions twice (Leah: 2 logged + 2 in Valant = 4). Now `E.interimPaidMins = max(logged, Valant)`; `ppuPaychexRows` uses it (closed snapshots without it fall back to the same max). Pay Period Snapshot shows it once (`interimPaidMins` in the summary). Drill-down → Meeting & admin time: interim rows say "1.25× FFS (interim supervision)" instead of "needs a rate", pending ones "awaiting approval", plus a box: paid X hrs = larger of logged Y vs Valant Z.
- **c234 — interim supervision is paid from Valant only (Michael's decision).** If the provider is an Interim Hourly Supervisor (Roster role, not SAL — `ppuSupIsInterim`), every SUP PAID **or** SUP UNPAID row they PERFORMED (they are the Valant provider) = **1 hour** in "Supervision: Interim Provided Hours" (1.25× FFS): `supProv.intMins = supProv.n*60` (row duration ignored). `E.interimPaidMins = Valant + payroll adjustments` (padj `mtg` of the interim type or custom pay 'interim'). Hand-logged "Interim Supervision Hours provided" entries in Meeting & Admin Time get kind `interimv`: **not paid**, a warning "Interim supervision logged by hand" in the problems list, shown in the master list / drill-down as "not paid — comes from Valant". The interim type is no longer offered when logging (staff picker `mtgTypesFor`, payroll entry, recurring meetings, adjustment meeting picker); the meeting type itself stays in CONFIG so old entries still read. Drill-down tally has an "Interim supervision provided" tile. Staff told not to log it by hand.
- **c235 — My Team: Entire practice tab removed** (Michael: practice-wide reporting will live in Insights & Reports). `clTabs()` offers only team / supv; `clSetTab` no longer accepts 'prac' (a saved 'prac' tab falls back). The 'teamprac' permission row is gone from Roles & permissions; `clPracScope` and the firestore.rules `pvLv('teamprac')` reads are left in place, unused. Anyone who only saw My Team through that tab no longer sees My Team.
- **c235 — Session types chart:** session types only exist for pay periods closed in Homebase Payroll Processing (kv/app_team_stats `cat`); earlier periods come from imported hours with no split, so the chart showed one bar. Those periods now draw as grey dashed "Types not recorded — paid before Payroll Processing in Homebase" bars of total hours (with legend), so the year still reads.
- **c236 — storage.rules: nath@advancepsychotherapy.org added to `isSuperStorage()`** (Private Docs read/upload/delete) next to Will and Michael. Her Super Admin permissions were right in Homebase, but Storage only sees custom claims (syncMyClaims), which weren't reaching her token. Hard-coded as a safety net; still worth checking why her claims don't sync (Roster email vs sign-in, function deployed?). Needs `firebase deploy --only storage`.
