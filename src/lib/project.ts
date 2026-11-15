import type { Answer, Project } from '../types'
import { allQuestions } from '../data/questions'
import { findSensitiveSignals } from './sensitive'

export const storageKey = 'discoveryStudio.project.v1'
const previousStorageKey = 'discovery-studio.project.v1'

export function loadSavedProject(): { value: string | null; migrated: boolean } {
  const current = localStorage.getItem(storageKey)
  if (current !== null) return { value: current, migrated: false }
  const previous = localStorage.getItem(previousStorageKey)
  if (previous === null) return { value: null, migrated: false }
  return { value: previous, migrated: true }
}

export function migrateSavedProject(value: string): void {
  localStorage.setItem(storageKey, value)
  localStorage.removeItem(previousStorageKey)
}

export function newProject(): Project {
  const now = new Date().toISOString()
  return {
    schemaVersion: 1,
    id: crypto.randomUUID(),
    name: 'Untitled discovery',
    createdAt: now,
    updatedAt: now,
    targetDate: '',
    answers: Object.fromEntries(
      allQuestions.map((question) => [
        question.id,
        { markdown: '', reviewed: false, unknown: false, sensitiveReviewed: false } satisfies Answer,
      ]),
    ),
  }
}

export function normalizeProject(value: unknown): Project {
  if (!value || typeof value !== 'object') {
    throw new Error('The selected file is not a valid project file.')
  }
  const input = value as Partial<Project>
  if (input.schemaVersion !== 1 || typeof input.answers !== 'object' || !input.answers) {
    throw new Error('This project file is invalid or uses an unsupported version.')
  }

  const project = newProject()
  project.id = typeof input.id === 'string' ? input.id : project.id
  project.name = typeof input.name === 'string' ? input.name : project.name
  project.createdAt = typeof input.createdAt === 'string' ? input.createdAt : project.createdAt
  project.updatedAt = new Date().toISOString()
  project.targetDate = typeof input.targetDate === 'string' ? input.targetDate : ''

  for (const question of allQuestions) {
    const answer = input.answers[question.id]
    if (answer && typeof answer === 'object') {
      const markdown = typeof answer.markdown === 'string' ? answer.markdown : ''
      const unknown = answer.unknown === true
      const sensitiveReviewed = answer.sensitiveReviewed === true
      project.answers[question.id] = {
        markdown,
        reviewed:
          answer.reviewed === true &&
          !unknown &&
          Boolean(markdown.trim()) &&
          (sensitiveReviewed || findSensitiveSignals(markdown).length === 0),
        unknown,
        sensitiveReviewed,
      }
    }
  }
  return project
}

export function getCompletion(project: Project): number {
  const reviewed = allQuestions.filter(
    (question) =>
      project.answers[question.id]?.reviewed &&
      !project.answers[question.id]?.unknown &&
      project.answers[question.id]?.markdown.trim() &&
      (project.answers[question.id]?.sensitiveReviewed ||
        findSensitiveSignals(project.answers[question.id]?.markdown ?? '').length === 0),
  ).length
  return Math.round((reviewed / allQuestions.length) * 100)
}

export function getGapLevel(completion: number): string {
  if (completion >= 90) return 'Very low'
  if (completion >= 75) return 'Low'
  if (completion >= 60) return 'Medium'
  if (completion >= 40) return 'High'
  return 'Severe'
}

export function getAnsweredCount(project: Project): number {
  return allQuestions.filter(
    (question) => project.answers[question.id]?.markdown.trim() && !project.answers[question.id]?.unknown,
  ).length
}
