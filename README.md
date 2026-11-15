# discoveryStudio

A guided discovery wizard for product, design, and engineering teams. The Vue prototype stores projects in the browser, exports project JSON, and compiles reviewed discovery answers into a Markdown PRD and OpenSpec ZIP.

## Requirements

- Node.js 20.19+ or 22.12+
- Python 3.10+
- A Claude API key for AI assistance (optional; the rest of the app works without it)

> A Claude chat subscription does not necessarily include Claude API access. API use requires a key from the [Claude Console](https://platform.claude.com/settings/keys) and may require separate billing.

## Run the Vue app

```powershell
npm install
npm run dev
```

The Vue development server proxies `/api` requests to Django at `http://127.0.0.1:8000`.

## Run the local Django API

In another PowerShell terminal:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env
```

Create an API key in the [Claude Console](https://platform.claude.com/settings/keys), then edit `backend\.env` and set `ANTHROPIC_API_KEY` to that value. Keep the key in this backend-only file; never put it in a Vue `VITE_...` variable or commit it.

```powershell
python backend\manage.py runserver 127.0.0.1:8000
```

The prototype server is for local development only. It has no user authentication or enterprise gateway integration. Do not expose it to a network.

## Data and privacy

Project drafts are autosaved in browser `localStorage`, which this app does not encrypt. Export the JSON project file to hand off a project or keep a separate copy. Use **Delete browser project** to clear the saved project.

Claude is optional. Before each AI request, the app asks the user to approve sending the current question/answer, conversation, target-date context, and human-reviewed project context. A local heuristic flags some potentially sensitive patterns in answers; flagged answers must be redacted or explicitly approved before they count as reviewed, are copied, or are exported. The detector cannot reliably identify names or all personal/regulated information. Review content yourself.

## Checks

```powershell
npm run build
```

See [the product and technical spec](docs/PRODUCT_SPEC.md) for the discovery model, scoring, export structure, privacy approach, and v1 scope.
