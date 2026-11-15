import { allQuestions } from '../data/questions'
import type { Project } from '../types'

const detectors: Array<[string, RegExp]> = [
  ['Email address', /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i],
  ['Phone number', /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/],
  ['Government ID-like number', /\b\d{3}-?\d{2}-?\d{4}\b/],
  ['Payment-card-like number', /\b(?:\d[ -]*?){13,19}\b/],
  ['Possible street address', /\b\d{1,6}\s+[\w.-]+\s+(?:street|st|road|rd|avenue|ave|boulevard|blvd|drive|dr|lane|ln)\b/i],
  ['Possible API credential', /\b(?:sk-ant-[\w-]{12,}|(?:api[_-]?key|secret|token)\s*[:=]\s*[\w-]{12,})\b/i],
]

export function findSensitiveSignals(text: string): string[] {
  return detectors.filter(([, pattern]) => pattern.test(text)).map(([label]) => label)
}

export function getUnreviewedSensitiveAnswers(project: Project): Array<{ question: string; signals: string[] }> {
  return allQuestions.flatMap((question) => {
    const answer = project.answers[question.id]
    if (!answer || answer.sensitiveReviewed) return []
    const signals = findSensitiveSignals(answer.markdown)
    return signals.length ? [{ question: question.title, signals }] : []
  })
}
