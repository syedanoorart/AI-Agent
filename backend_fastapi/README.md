# SkillPilot AI — FastAPI Roadmap Adaptation Service

Modular Python FastAPI backend powering `POST /api/roadmap/adapt` with:
- **Primary AI Provider**: Google Gemini (`GEMINI_API_KEY`, default `GEMINI_MODEL=gemini-2.5-flash`)
- **Configurable Fallback Provider**: Groq (`GROQ_API_KEY`), OpenRouter (`OPENROUTER_API_KEY`), OpenAI (`OPENAI_API_KEY`), or any OpenAI-compatible API (`AI_FALLBACK_BASE_URL` + `AI_FALLBACK_API_KEY` + `AI_FALLBACK_MODEL`)
- **SHA-256 TTL Cache**: Prevents redundant API calls for identical student profiles/progress
- **Honest Error Handling**: Returns HTTP 429 / 503 / 504 transparently without fabricating fake outputs

## Local Run

```bash
cd backend_fastapi
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

## Connecting to the SkillPilot Express/React App

Set in your server environment (never in frontend `VITE_*` variables):

```env
FASTAPI_BACKEND_URL=http://localhost:8000
FASTAPI_INTERNAL_SECRET=your-shared-secret
GEMINI_API_KEY=...
# Optional fallback provider (used automatically if Gemini is rate-limited or unavailable):
GROQ_API_KEY=...
```

When `FASTAPI_BACKEND_URL` is configured, SkillPilot's `POST /api/roadmap/adapt` route automatically proxies adaptation requests to this FastAPI service. When `FASTAPI_BACKEND_URL` is unset (e.g., in Node-only hosting), SkillPilot automatically uses the identical modular multi-provider service built into `server/services/roadmapAiProvider.ts`.
