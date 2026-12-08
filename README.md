# EventSphere — Intelligent University Event Workforce & Operations Platform

> **Pilot Target:** Lovely Professional University (LPU), Punjab, India  
> **Tenancy Mode:** Single-tenant university system  
> **Core Intelligence:** Google OR-Tools CP-SAT Mixed-Integer Programming + Explainability Engine + Assistive AI  

---

## 1. System Overview

**EventSphere** is an end-to-end operational platform built specifically for university event workforces. It centralizes recruitment, screening, interview scoring, multi-constraint shift optimization, live attendance tracking, instant no-show reallocation, and verified Duty Leave (DL) records.

### Core Domain Flow
$$\text{University} \longrightarrow \text{Departments/Clubs} \longrightarrow \text{Events} \longrightarrow \text{Roles \& Shifts} \longrightarrow \text{Applications} \longrightarrow \text{Deterministic Matching} \longrightarrow \text{Live Attendance} \longrightarrow \text{Verified Duty \& DL Slip}$$

---

## 2. User Roles & Pre-Seeded Demo Accounts

The application features a **1-click Role Switcher** in the top navigation bar, allowing immediate switching between all four roles without manual credential entry:

| Role | Name & Email | Password | Primary Console & Responsibilities |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@lpu.in`<br>*(Dr. Ramesh Sharma)* | `Admin@123` | **LPU Global Console:** Institutional metrics, department registry (SCSE, DSW, Clubs), university-wide audit trail, hours reporting. |
| **Department Admin** | `scse.head@lpu.in`<br>*(Prof. Harpreet Kaur)* | `Admin@123` | **SCSE Department Portal:** Department events oversight, student volunteer directory, duty leave endorsements. |
| **Event Coordinator** | `coordinator.techfest@lpu.in`<br>*(Vikramaditya Rao)* | `Admin@123` | **Event Operations Console:** Role/shift builder, applicant screening & interview rubric, OR-Tools matching solver, live attendance check-in/out, 1-click no-show reallocation, and verified duty certification. |
| **Student Volunteer** | `rahul.12109845@lpu.in`<br>*(Rahul Sharma)* | `Volunteer@123` | **Student Portal:** Event discovery, 1-click applications, assigned shifts schedule, on-site QR check-in pass, and Volunteer Passport with downloadable DL slips. |
| **Student Volunteer (Fairness Demo)** | `priya.12108721@lpu.in`<br>*(Priya Verma)* | `Volunteer@123` | Low historical duty hours (4 hrs) demonstrating positive equity priority in the optimization solver. |

---

## 3. Tech Stack & Architecture

- **Frontend:** React with Tailwind CSS, Lucide Icons, and Vite (built to `frontend/dist` and served statically by Express at `http://localhost:5000`).
- **Backend API:** Node.js with **Express** (REST API on port `5000`, JWT authentication, role guards, PDFKit slip generator).
- **Matching & Optimization Microservice:** Python 3.12 (FastAPI on port `8000`, **Google OR-Tools CP-SAT Solver**).
- **Database Layer (Dual-Mode):**
  - **PostgreSQL (`pg`):** Connects to any local or cloud PostgreSQL instance (Neon, Supabase, Railway, Render) using `DATABASE_URL` in `backend/.env`.
  - **Auto-Schema Migrations:** Running `npm run db:migrate` in `backend` automatically provisions all tables, foreign keys, and indexes from `backend/src/db/schema.sql`.
  - **Zero-Config Persistent Storage:** When PostgreSQL is not active, user and operational data is safely and persistently stored and fetched from the disk database (`backend/data/database.json`), ensuring zero data loss across restarts.
- **Assistive AI:** Pluggable LLM client supporting both offline heuristic generation and Google Gemini API for role templates, skill extraction, and understaffing risk prediction.
- **Cryptographic Duty Seal:** SHA-256 tamper-evident verification hash on every Duty Leave (DL) record.

---

## 4. Quick Start Guide (Local Execution)

### Option A: 1-Click Launch (Recommended for Windows)
Double-click `start.bat` in the root folder. It will:
1. Launch the Python OR-Tools microservice on port `8000`.
2. Launch the Express server and web app on port `5000`.
3. Open `http://localhost:5000` in your default browser.

---

### Option B: Manual Terminal Execution

#### 1. Start the Python Optimization Microservice (Port 8000)
```powershell
cd optimizer
python main.py
```
*Health check available at: `http://localhost:8000/health`*  
*Swagger API documentation at: `http://localhost:8000/docs`*

#### 2. Start the Express Web Server (Port 5000)
In a second terminal window:
```powershell
cd backend
npm start
```
*Access the web application at: `http://localhost:5000`*

---

## 5. End-to-End Operational Walkthrough

### Step 1: Browse & Apply (Student Flow)
1. Switch to **Student Volunteer** using the top header dropdown.
2. Under **Explore Events & Apply**, view upcoming LPU events (e.g. *LPU OneIndia Youth Fest 2026* or *International Tech Conclave*).
3. Click **Apply Now**, input your experience statement (e.g., *"I have handled stage audio consoles and desk registration"*).
4. Notice how the Assistive AI extracts standardized skill tags (`Stage Sound & Lighting Tech`, `Registration & Desk Coordination`).

### Step 2: Screen & Optimize (Coordinator Flow)
1. Switch to **Event Coordinator** in the header.
2. Under **1. Intelligent Matcher**, click **Run Optimization Solver**.
3. View the optimization result:
   - Solver status (`OPTIMAL`).
   - Detailed factor breakdown cards for each volunteer showing **Skill Fit %**, **Availability Match**, **Workload Fairness Penalty**, and **Experience Weight**.
   - Review the deterministic plain-English rationale for every assignment.
4. Click **Confirm & Lock Rosters** to finalize assignments and dispatch notifications to students.

### Step 3: Event-Day Attendance & Live Operations (Coordinator Flow)
1. Go to tab **2. Live Operations**.
2. View real-time headcount vs. required quota.
3. Click **Check In** to verify on-site student presence.
4. Test the **No-Show Replacement Pipeline**:
   - Click **Mark No-Show** on a volunteer.
   - The **Immediate Standby Reallocation Queue** instantly calculates the top 3 replacement candidates on campus based on required skills and fairness ratings.
   - Click **Dispatch & Reassign Shift** to backfill the vacant slot in one click.

### Step 4: Duty Verification & Official DL Slip (Volunteer & Coordinator Flow)
1. In Live Operations, click **Verify Duty** on a checked-in volunteer.
2. Enter verified hours (e.g., `5.0`). A cryptographic SHA-256 verification hash is generated.
3. Click **Export LPU DL Manifest (CSV)** to download the university-formatted attendance roster.
4. Switch to **Student Volunteer** $\to$ tab **Volunteer Passport & DL Slips**.
5. Click **PDF Slip** to view and download the official, printable **LPU Duty Leave Verification Slip** complete with student registration number, hours, and cryptographic hash seal.

---

## 6. Running Integration Tests

To run the complete automated test suite (covering authentication, matching, live check-in, no-show reallocation, duty verification, and AI planning):

```powershell
node backend/tests/api.test.js
```

Expected output:
```text
--- STARTING EVENTSPHERE BACKEND INTEGRATION TESTS ---
  [PASS] GET /health returns 200 OK
  [PASS] POST /api/v1/auth/login works for Super Admin
  [PASS] POST /api/v1/auth/login works for Coordinator
  [PASS] POST /api/v1/auth/login works for Volunteer
  [PASS] GET /api/v1/events lists seeded LPU events
  [PASS] POST /api/v1/events/evt-oneindia-2026/generate produces explainable recommendations
  [PASS] GET /api/v1/operations/events/evt-oneindia-2026/live-roster returns real-time status
  [PASS] POST /api/v1/operations/assignments/asg-1/check-in marks attendance
  [PASS] POST /api/v1/duty/assignments/asg-1/verify-duty creates cryptographic duty record
  [PASS] GET /api/v1/operations/shifts/shift-reg-morning/reallocation-standbys ranks available standbys
  [PASS] POST /api/v1/ai/plan-event returns structured role/shift recommendations
  [PASS] POST /api/v1/ai/extract-skills extracts normalized skills from text
  [PASS] GET /api/v1/analytics/university-overview returns institutional summary
=======================================================
TEST RESULTS: 13 PASSED | 0 FAILED
=======================================================
```

---

## 7. Cloud Deployment Configuration

- **Frontend:** Deployable to Vercel via standard Next.js / Vite build (`npm run build`).
- **Express Backend:** Deployable to Render or Railway with start command `npm start` and environment variables defined in `backend/.env.example`.
- **Optimization Microservice:** Deployable to Render or Railway Python runtime with start command `uvicorn main:app --host 0.0.0.0 --port $PORT` from the `optimizer/` directory.

---

## 8. Design System, Accessibility & Performance Architecture

### Visual Design System & Theme Support
- **Design Language:** Full-width Light/Dark workspace (`#f5f6fa` / `#ffffff` in Light Mode; `#0b0d14` / `#131622` in Dark Mode) paired with `#6161ff` / `#7373ff` primary action violet and harmonized pastel sticky-note surface accents.
- **Light & Dark Themes:** Powered by RGB-triplet CSS custom properties (`:root` and `.dark`) mapped into Tailwind tokens (`frontend/src/index.css` & `frontend/tailwind.config.js`), toggled from the persistent header control (`eventsphere_theme` in `localStorage`).
- **Typography & Spacing:** **Outfit** (display & headings) and **Plus Jakarta Sans** (body & UI) on an 8px spacing base, full-width responsive gutters, `24px` card radii, `6px` inputs/status pills, and full-pill (`rounded-full`) CTA buttons.
- **Folder Organization:** Documentation files reside in `docs/`, frontend views in `frontend/src/pages/`, shared UI primitives in `frontend/src/components/ui/`, layout chrome in `frontend/src/components/layout/`, and backend layers in `backend/src/{db,middleware,routes,services,utils}/`.

### Accessibility (WCAG 2.2 AA Targets)
- **Keyboard & Focus:** Global `:focus-visible` violet outline, skip-to-content link (`#main-content`), `Escape` + backdrop-click dismissal on all dialogs (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`), and responsive mobile navigation drawer (`aria-expanded`, `aria-controls`).
- **Forms & Feedback:** Explicit `htmlFor`/`id` label bindings on inputs, inline `StatusBanner` announcements (`role="alert"` / `role="status"`), and `@media (prefers-reduced-motion: reduce)` motion reduction support.

### Performance & Code Simplification
- **Frontend:** Route/role views (`LoginPage`, `AdminView`, `DeptAdminView`, `CoordinatorView`, `VolunteerView`) are code-split with `React.lazy()` + `Suspense`; `HomePage` stays eager for fast initial paint. Unused icon imports and TypeScript dev stubs were removed, and `useMemo` avoids repeated club directory filtering.
- **Backend:** Express serves Vite-hashed `/assets/*` with `Cache-Control: public, max-age=31536000, immutable` and `index.html` with `no-cache`. Route handlers use `Map`-backed `indexBy` lookups and batched `database.json` writes instead of N+1 scans and per-item disk flushes.
- **Local Port Note:** On macOS, if port `5000` is occupied (e.g. AirPlay Receiver), start the backend with `PORT=5001 node backend/src/server.js`.

### AI-Assisted Development Transparency
- **Original Core Domain & Solver:** University workforce workflow, LPU pilot dataset, Express REST API, SHA-256 Duty Leave verification, and Google OR-Tools CP-SAT constraint solver.
- **AI-Assisted Enhancements:** Codebase simplification (Ponytail refactoring), unified Light/Dark design system, WCAG 2.2 AA accessibility upgrades, React code-splitting, and documentation updates.


