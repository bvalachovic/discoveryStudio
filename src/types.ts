export interface Answer {
  markdown: string
  reviewed: boolean
  unknown: boolean
  sensitiveReviewed: boolean
}

export interface Project {
  schemaVersion: 1
  id: string
  name: string
  createdAt: string
  updatedAt: string
  targetDate: string
  answers: Record<string, Answer>
}

export interface Question {
  id: string
  title: string
  prompt: string
  placeholder: string
  required: boolean
}

export interface QuestionSection {
  id: string
  title: string
  description: string
  questions: Question[]
}
