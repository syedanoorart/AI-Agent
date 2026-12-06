# SkillPilot AI

**Discover your potential. Build your skills. Prove your abilities.**

SkillPilot AI is a full-stack career intelligence, practical skill verification, and adaptive learning platform built for university and engineering students across disciplines. It combines live AI mentorship, adaptive assessments, degree-aware practical labs, live hiring market intelligence, employer alignment, and n8n workflow automation—all grounded in each authenticated student's actual academic profile.

---

## Key Capabilities

- **Personalized Academic Profile & Email OTP Auth**: Authenticated sessions powered by Supabase Auth and Brevo Email OTP delivery, dynamically tailoring roles, skills, assessments, and labs to each student's degree, branch/discipline, skills, interests, and target career role.
- **AI Career Companion & n8n AI Workflow Bridge**: Server-side Express proxy (`POST /api/n8n/ai-workflow`) connecting SkillPilot directly to a production n8n AI workflow across five actions:
  - `career_guidance`
  - `companion_assessment`
  - `skill_gap`
  - `learning_roadmap`
  - `internship_guidance`
- **Adaptive Skill Assessments & Skill DNA**: Diagnostic challenges and rubric-backed scoring that separate claimed, demonstrated, and verified skills.
- **Universal Practical Labs & Electronics / Core Labs**: Hands-on degree-wise virtual labs, hardware/circuit design evaluations, and project arena reviews with recruiter-ready feedback.
- **Live Market & Employer Intelligence**: Real-time hiring demand, skill signals, and company engineering stack alignment powered by Olostep live web intelligence (with automatic Crustdata failover).
- **Adaptive Learning Roadmaps & Career Readiness Reports**: Evidence-based readiness tracking, milestone adaptation, and exportable career readiness summaries.

---

## System Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│                 Frontend — React 19 + Vite + Tailwind                │
│  Dashboard · AI Companion · Assessments · Skill Gap · Roadmap · Labs │
│         Market Intelligence · Employer Intelligence · Readiness      │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ /api/* (Server-side proxy only)
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                Backend — Node.js + Express (server.ts)               │
│  ┌──────────────┐ ┌──────────────────┐ ┌───────────────────────────┐ │
│  │  Gemini AI   │ │  n8n Production  │ │  Olostep + Brevo OTP      │ │
│  │  Engine      │ │  Webhook Client  │ │  Live Intel & Auth Email  │ │
│  └──────────────┘ └──────────────────┘ └───────────────────────────┘ │
│  ┌─────────────────────────────────────────────────────────────────┐ │
│  │        Supabase PostgreSQL + RLS (with local JSON fallback)     │ │
│  └─────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Recharts, Motion
- **Backend**: Node.js, Express, TypeScript (`tsx`), Zod validation
- **AI & Intelligence**: Google GenAI SDK (`@google/genai`), n8n Production Webhook Workflow, Olostep Live Web Intelligence
- **Auth & Persistence**: Supabase Auth + PostgreSQL with Row Level Security (RLS), Brevo Email OTP

---

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your credentials (keep all secrets server-side; never put API keys or service role secrets in `VITE_*` variables):

```bash
cp .env.example .env
```

Minimum recommended server variables:
- `GEMINI_API_KEY` — Gemini AI generation and evaluation
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` — Authentication and persistent database storage
- `N8N_WEBHOOK_URL` — Production n8n webhook URL (routes all 5 AI actions and 5 background workflows)
- `N8N_WEBHOOK_SECRET` — Optional HMAC signing and callback verification secret
- `OLOSTEP_API_KEY` — Live Market & Employer Intelligence
- `BREVO_API_KEY`, `OTP_EMAIL_FROM` — Email OTP delivery

### 3. Initialize Supabase Database

Open your **Supabase SQL Editor**, paste the entire contents of `supabase/complete_setup.sql`, and click **Run**.

This single idempotent script creates all tables (profiles, skills, assessments, roadmaps, labs, career readiness reports, and workflow state), enables strict Row Level Security (`auth.uid()`), applies least-privilege grants, and reloads the PostgREST schema cache automatically.

> **Important**: Set `SUPABASE_SERVICE_ROLE_KEY` to your project's **service_role / secret key** (not the publishable anon key) so backend server synchronization can persist records cleanly.

### 4. Run Locally

```bash
npm run dev
```

The app and Express API run together on `http://localhost:3000`.

### 5. Production Build & Type Check

```bash
npm run lint
npm run build
npm start
```

---

## n8n Production Webhook Contract

SkillPilot sends signed JSON `POST` requests from the Express server to `N8N_WEBHOOK_URL` with both flat fields and nested `profile`/`student` objects:

```json
{
  "source": "skillpilot-ai-3",
  "action": "career_guidance",
  "prompt": "Provide personalized career guidance...",
  "student_id": "<authenticated-student-id>",
  "full_name": "<student-name>",
  "degree": "<student-degree>",
  "branch": "<student-branch>",
  "target_role": "<student-target-role>",
  "skills": ["..."],
  "interests": ["..."],
  "profile": { "...": "..." }
}
```

Security headers included automatically:
- `X-SkillPilot-Action`
- `X-SkillPilot-Workflow`
- `X-SkillPilot-Execution-Id`
- `X-SkillPilot-Signature` (HMAC-SHA256 when `N8N_WEBHOOK_SECRET` is configured)

---

## Security Practices

- All AI API keys, Olostep keys, Brevo keys, Supabase service keys, and n8n webhook URLs remain strictly server-side.
- Outbound n8n URLs are validated against private/loopback/link-local SSRF targets.
- Row Level Security enforces per-student data isolation across all Supabase tables.
- Local runtime fallback files (`.skillpilot_data/`) and `.env*` secrets are excluded from Git via `.gitignore`.
