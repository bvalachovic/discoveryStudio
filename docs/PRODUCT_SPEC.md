# discoveryStudio — Product and Technical Spec

## Purpose

discoveryStudio helps cross-functional enterprise teams understand a user need and the domain behind it before committing to a solution. It is intentionally useful to teams starting with little or no discovery: the first job is to make the questions visible, approachable, and hard to skip—not to grade research quality.

The app guides teams from the problem and current workflow through outcomes, data, changeability, and constraints. It creates a reviewable Markdown PRD and an OpenSpec change package. It does not generate screens or treat CRUD as a default solution.

## Principles

- Start with a human need; do not accept a feature or screen as a problem statement.
- Desired outcomes describe a change, not an output or deliverable.
- Discover the current workflow and domain data before proposing UI.
- Keep unknowns visible. AI must not invent missing facts.
- A human must review an answer before it counts toward discovery coverage.
- Discovery remains necessary regardless of deadline or team capacity.
- Keep discovery coverage and delivery timeline assessment separate.
- Prefer changeable business content, policies, and configuration where safe, with ownership, audit, versioning, and permission requirements made explicit.
- A disposable front end should not become an accidental permanent platform.
- Keep project files portable; make persistence replaceable so a future Django API/database can be introduced without replacing the discovery UI.

## Users

Product managers/owners, designers, engineers, and other stakeholders preparing a project proposal. The v1 prototype supports one editor at a time; users share a project through import/export files rather than live collaboration.

## Discovery flow

1. **Understand the problem:** problem/opportunity, person with the need, current impact, and current workaround.
2. **Define outcomes:** desired outcome (not an output), definition of success, and 2–3 leading measures.
3. **Map the workflow:** current workflow, bottlenecks, exceptions, and failure paths.
4. **Understand the data:** existing sources of truth, domain objects, attributes and ownership, relationships/lifecycle, and Mermaid entity/workflow diagrams.
5. **Plan for change:** rules/content expected to change, change authority and governance, integrations/permissions, and non-negotiable constraints.
6. **Record target date:** a delivery input, shown separately from discovery coverage. V1 does not collect capacity or estimates and must not present a date-only feasibility guess as a forecast.

Each answer has a Markdown artifact. Blank answers remain blank in exports. AI-drafted content remains a draft until a human marks it reviewed.

## Discovery coverage meter

V1 uses a transparent, equal-weight count of human-reviewed answers in the discovery questions. No evidence-quality scoring or configurable weights are required for the initial prototype.

| Reviewed coverage | Gap-level label |
|---|---|
| 0–39% | Severe |
| 40–59% | High |
| 60–74% | Medium |
| 75–89% | Low |
| 90–100% | Very low |

Show the percentage, label, and reviewed/total question count. Do not equate the label with project success, delivery risk, or validated evidence. A blank answer cannot be marked reviewed. Users may record an explicit unknown, but it remains an open gap and does not increase coverage. Later versions may add evidence, confidence, critical-question overrides, team-specific weights, or outcome validation; those are explicitly out of v1.

### Timeline

The target date is recorded independently. V1 may note that a date has passed, but otherwise reports that feasibility has not been assessed because capacity, scope estimates, and dependencies are not captured. Do not reduce the discovery score when a deadline is close or resourcing is limited. Later versions may incorporate capacity, dependencies, and estimate confidence as a distinct delivery-risk assessment.

## AI assistant

- A user may ask Claude to interview them with follow-up questions or draft a Markdown answer from notes.
- The user selects an available Claude model.
- Claude receives only the current question/answer, conversation, and other human-reviewed project answers provided as context.
- The target date is included as timeline context only. Claude must not treat it as a discovery criterion or make a delivery-feasibility claim without capacity, scope estimates, and dependencies.
- Before each request, the user explicitly approves sending the displayed content/context.
- A local heuristic scans likely email, phone, government ID, payment card, street address, and API credential patterns in answers. If signals are found, explain them and let the user redact or explicitly approve keeping them in the project before marking, copying, or exporting the answer. Require a separate approval before sending any flagged content to Claude. Detection is imperfect, especially for names; show a reminder to inspect personally identifying or regulated information even when no signal was detected.
- AI output is untrusted draft text. It must not be marked reviewed automatically. Show AI/service errors without success-shaped fallbacks.
- V1 makes direct Claude API calls from the local Django server. The API key is server-side only; this local prototype is not an authenticated enterprise service. Before internal deployment, replace the direct credential integration with the approved enterprise gateway/Keeper-backed secret-management and add enterprise authentication, authorization, privacy, and operational controls.
- A Claude chat subscription does not necessarily include API access or API billing. API access requires a Claude Console key and may require separate billing.

## Artifacts and exports

### PRD

One Markdown file containing project name, generation date, reviewed discovery coverage and gap-level label, separate timeline status, all discovery sections, Mermaid sources, and a list of unanswered questions. Unanswered answer sections are intentionally blank; do not fill them with assumptions.

### OpenSpec ZIP

The archive contains `PRD.md` and an OpenSpec change directory:

```text
openspec/changes/discovery-<id>/
  proposal.md
  design.md
  tasks.md
  specs/discovery-outcomes/spec.md
```

The OpenSpec artifacts are generated from the same project data as the PRD. The proposal follows the current Intent/Scope/Approach structure; the delta spec uses ADDED Requirements with GIVEN/WHEN/THEN scenarios; design and task artifacts follow the standard change folder conventions. V1 exports draft content in the OpenSpec proposal/spec/design/tasks structure; teams should verify output with their installed OpenSpec CLI/version. OpenSpec compatibility is a release acceptance requirement, not a claim that arbitrary customized templates are supported.

Also support standalone project JSON export/import for file-based handoff.

## Prototype architecture

- Vue 3, TypeScript, Vite, WebAwesome, and JSZip in the browser.
- Browser `localStorage` autosave; project JSON import/export; explicit delete control. Local browser storage is not encrypted by this app.
- A Django API boundary supports Claude requests and keeps the key out of the browser. A later API-backed repository can replace local persistence without changing the discovery UI/project contract.
- `ANTHROPIC_API_KEY` belongs in the backend `.env`, which must be ignored by Git. Commit only `.env.example`.
- Local development is not production-ready: no authentication, server-side persistence, live collaboration, or enterprise gateway integration in v1.

## Accessibility

Build toward WCAG 2.1 AA: semantic landmarks/headings, complete keyboard access and visible focus, appropriately named controls, sufficient contrast, accessible errors/status announcements, responsive layout, and reduced-motion support. Validate with automated checks plus keyboard and screen-reader testing before release; visual styling alone does not establish conformance.

## Out of scope for v1

- Shared live editing, account management, authentication, and server-side project storage.
- Enterprise deployment, production hardening, authorization, Keeper integration, or a shared AI gateway.
- Evidence quality, confidence scoring, configurable weights, and quantitative delivery estimates.
- Automatic schema generation or screen building.
- Guaranteed sensitive-data detection or compliance certification.

## Acceptance criteria for the prototype

- A new project can be completed without AI.
- All discovery stages are navigable and each answer is independently editable.
- Only non-empty, human-reviewed answers affect discovery coverage.
- Explicitly unknown answers remain open gaps and do not increase discovery coverage.
- Target-date information does not affect discovery coverage.
- Project data autosaves locally and can be exported/imported as JSON.
- PRD and OpenSpec ZIP exports are downloadable, retain blank sections, and include Mermaid source fields.
- Claude requests are sent through Django, with the key never exposed to client code.
- The user must approve each AI request; likely sensitive patterns are flagged and can be redacted or explicitly overridden.
- Unreviewed flagged patterns prevent the affected answer from being marked complete or included in exports.
- Claude and local storage errors are communicated clearly.
- The interface supports keyboard use, responsive layouts, and visible focus.
