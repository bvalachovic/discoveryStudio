import JSZip from 'jszip'
import { allQuestions, sections } from '../data/questions'
import type { Project } from '../types'
import { getCompletion, getGapLevel } from './project'
import { findSensitiveSignals } from './sensitive'

function answer(project: Project, id: string): string {
  return project.answers[id]?.markdown.trim() || ''
}

function sectionMarkdown(project: Project, title: string, ids: string[]): string {
  return `### ${title}\n\n${ids
    .map((id) => {
      const answerState = project.answers[id]
      const hasSensitiveSignal = Boolean(answerState && findSensitiveSignals(answerState.markdown).length)
      const reviewLabel = hasSensitiveSignal && !answerState?.sensitiveReviewed
        ? 'Sensitive content — review required'
        : answerState?.unknown
          ? 'Open question — explicitly unknown'
          : answerState?.reviewed
            ? 'Reviewed'
            : 'Draft / unanswered'
      return `**Status:** ${reviewLabel}\n\n${answer(project, id)}`
    })
    .join('\n\n')}\n`
}

export function createPrd(project: Project): string {
  const completion = getCompletion(project)
  const lines = [
    `# ${project.name.trim() || 'Untitled discovery'} — Product Requirements Document`,
    '',
    `> **Discovery coverage:** ${completion}% · **Discovery gap level:** ${getGapLevel(completion)} · **Timeline:** ${timelineStatus(project)}`,
    '',
    `> Generated ${new Date().toLocaleDateString()}. Reviewed answers are distinguished from drafts; blank sections are intentionally left unresolved.`,
    '',
    '## Problem and opportunity',
    sectionMarkdown(project, 'Problem', ['problem']),
    sectionMarkdown(project, 'Who has the need?', ['persona']),
    sectionMarkdown(project, 'Current impact', ['impact']),
    sectionMarkdown(project, 'Current workarounds', ['workaround']),
    '## Outcomes and measures',
    sectionMarkdown(project, 'Desired outcome (not an output)', ['outcome']),
    sectionMarkdown(project, 'Definition of success', ['success']),
    sectionMarkdown(project, 'Leading measures', ['leading-measures']),
    '## Current workflow',
    sectionMarkdown(project, 'Workflow', ['workflow']),
    sectionMarkdown(project, 'Bottlenecks', ['bottlenecks']),
    sectionMarkdown(project, 'Exceptions and failure paths', ['exceptions']),
    '## Data and domain',
    sectionMarkdown(project, 'Existing data and sources of truth', ['data-sources']),
    sectionMarkdown(project, 'Domain objects', ['objects']),
    sectionMarkdown(project, 'Object attributes', ['attributes']),
    sectionMarkdown(project, 'Relationships and lifecycle', ['relationships-lifecycle']),
    '### Entity relationship diagram',
    '```mermaid',
    answer(project, 'entity-diagram'),
    '```',
    '',
    '### User workflow diagram',
    '```mermaid',
    answer(project, 'workflow-diagram'),
    '```',
    '',
    '## Changeability and governance',
    sectionMarkdown(project, 'Rules and content expected to change', ['changeable-rules']),
    sectionMarkdown(project, 'Change ownership and governance', ['change-governance']),
    '## Integrations and constraints',
    sectionMarkdown(project, 'Systems, integrations, and permissions', ['integrations']),
    sectionMarkdown(project, 'Constraints', ['constraints']),
    `## Delivery timeline\n\n${project.targetDate ? `Target date: ${project.targetDate}.` : ''} ${timelineStatus(project)}\n`,
    '## Unanswered discovery questions',
    unansweredQuestions(project),
  ]
  return lines.join('\n')
}

function timelineStatus(project: Project): string {
  if (!project.targetDate) return 'Not assessed — no target date provided.'
  const target = new Date(`${project.targetDate}T00:00:00`)
  if (Number.isNaN(target.getTime())) return 'Not assessed — target date is invalid.'
  const daysUntil = Math.ceil((target.getTime() - Date.now()) / 86_400_000)
  if (daysUntil < 0) return `Target date has passed (${project.targetDate}); update it.`
  return `Target date ${project.targetDate} recorded. Feasibility is not assessed: scope, estimates, dependencies, and team capacity are not captured.`
}

function unansweredQuestions(project: Project): string {
  const unanswered = allQuestions.filter((question) => {
    const answerState = project.answers[question.id]
    return (
      !answer(project, question.id) ||
      answerState?.unknown ||
      (Boolean(findSensitiveSignals(answerState?.markdown ?? '').length) && !answerState?.sensitiveReviewed)
    )
  })
  if (unanswered.length === 0) return 'No unanswered questions.'
  return unanswered.map((question) => `- ${question.title}`).join('\n')
}

function openSpec(project: Project, file: 'proposal' | 'design' | 'tasks' | 'spec'): string {
  const answersById = Object.fromEntries(allQuestions.map((question) => [question.id, answer(project, question.id)]))
  const safeProject = project.name.trim() || 'Untitled discovery'
  if (file === 'proposal') {
    return `# Proposal: ${safeProject}

## Intent

${answersById.problem}

${answersById.persona}

${answersById.impact}

${answersById.workaround}

## Scope

### Desired outcome

${answersById.outcome}

### Success and leading measures

${answersById.success}

${answersById['leading-measures']}

### Workflow and domain

${answersById.workflow}

${answersById.objects}

## Approach

Use the design artifact to resolve workflow, data ownership, integration, and changeability decisions before deriving screens. Open questions remain explicit in the PRD.
`
  }
  if (file === 'design') {
    return `# Design: ${safeProject}

## Context

${answersById.workflow}

## Goals and non-goals

### Goals

${answersById.outcome}

${answersById['changeable-rules']}

### Non-goals

Do not treat screen construction as the starting point or imply that unanswered discovery questions are resolved.

## Domain model

${answersById['data-sources']}

${answersById.objects}

${answersById.attributes}

${answersById['relationships-lifecycle']}

### Entity relationship diagram

\`\`\`mermaid
${answersById['entity-diagram']}
\`\`\`

### User workflow diagram

\`\`\`mermaid
${answersById['workflow-diagram']}
\`\`\`

## Decisions

${answersById['change-governance']}

${answersById.integrations}

${answersById.constraints}

## Risks and open questions

${unansweredQuestions(project)}
`
  }
  if (file === 'tasks') {
    return `# Tasks

## Discovery follow-through

- [ ] 1. Validate the problem, affected people, and current impact
- [ ] 2. Confirm desired outcomes and leading measures
- [ ] 3. Walk through workflow bottlenecks and exception paths
- [ ] 4. Resolve unanswered or draft data-model decisions

## Design and engineering

- [ ] 5. Define the domain model, ownership, lifecycle, and migration approach
- [ ] 6. Decide which changing rules/content belong in governed configuration
- [ ] 7. Specify integrations, permissions, and operational constraints
- [ ] 8. Derive user flows and screens from reviewed workflow and domain decisions
- [ ] 9. Validate the solution against outcomes and measures
`
  }
  return `# Delta for Discovery Outcomes

## ADDED Requirements

### Requirement: Support the documented user outcome

The solution MUST support the desired outcome: ${answersById.outcome || '[Unanswered: desired outcome]'}

Success looks like: ${answersById.success || '[Unanswered: definition of success]'}

#### Scenario: A person completes the documented workflow

- **GIVEN** a person has the documented need: ${answersById.persona || '[Unanswered: affected person]'}
- **WHEN** they follow the documented workflow: ${answersById.workflow || '[Unanswered: workflow]'}
- **THEN** the solution supports the desired outcome: ${answersById.outcome || '[Unanswered: desired outcome]'}
`
}

export async function downloadOpenSpecZip(project: Project): Promise<void> {
  const zip = new JSZip()
  const changeId = `discovery-${project.id.slice(0, 8)}`
  const root = `openspec/changes/${changeId}`
  zip.file('PRD.md', createPrd(project))
  zip.file(`${root}/proposal.md`, openSpec(project, 'proposal'))
  zip.file(`${root}/design.md`, openSpec(project, 'design'))
  zip.file(`${root}/tasks.md`, openSpec(project, 'tasks'))
  zip.file(`${root}/specs/discovery-outcomes/spec.md`, openSpec(project, 'spec'))
  const blob = await zip.generateAsync({ type: 'blob' })
  saveBlob(blob, `${slug(project.name)}-discovery-openspec.zip`)
}

export function downloadPrd(project: Project): void {
  saveBlob(new Blob([createPrd(project)], { type: 'text/markdown;charset=utf-8' }), `${slug(project.name)}-PRD.md`)
}

export function downloadProject(project: Project): void {
  saveBlob(
    new Blob([JSON.stringify(project, null, 2)], { type: 'application/json;charset=utf-8' }),
    `${slug(project.name)}-project.json`,
  )
}

function slug(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'discovery'
}

function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function getSectionStatus(project: Project, sectionId: string): string {
  const section = sections.find((item) => item.id === sectionId)
  if (!section) return 'Not started'
  const count = section.questions.filter((question) => project.answers[question.id]?.reviewed).length
  const unknown = section.questions.filter((question) => project.answers[question.id]?.unknown).length
  if (count === section.questions.length) return 'Reviewed'
  if (count && unknown) return `${count} reviewed · ${unknown} open`
  if (unknown) return `${unknown} open question${unknown === 1 ? '' : 's'}`
  return count ? `${count}/${section.questions.length}` : 'Not started'
}
