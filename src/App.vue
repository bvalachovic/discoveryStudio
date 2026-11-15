<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import '@awesome.me/webawesome/dist/components/button/button.js'
import '@awesome.me/webawesome/dist/components/badge/badge.js'
import '@awesome.me/webawesome/dist/components/progress-bar/progress-bar.js'
import { allQuestions, sections } from './data/questions'
import { downloadOpenSpecZip, downloadPrd, downloadProject, getSectionStatus } from './lib/exports'
import {
  getAnsweredCount,
  getCompletion,
  getGapLevel,
  loadSavedProject,
  migrateSavedProject,
  newProject,
  normalizeProject,
  storageKey,
} from './lib/project'
import { findSensitiveSignals, getUnreviewedSensitiveAnswers } from './lib/sensitive'
import type { Project } from './types'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

const project = reactive<Project>(newProject())
const activeQuestionId = ref(allQuestions[0].id)
const activeSectionId = ref(sections[0].id)
const chat = ref<ChatMessage[]>([])
const chatDraft = ref('')
const agentMode = ref<'interview' | 'draft'>('interview')
const selectedModel = ref('claude-sonnet-4-5')
const aiReviewed = ref(false)
const isSending = ref(false)
const aiStatus = ref<'checking' | 'ready' | 'missing-key' | 'offline'>('checking')
const notice = ref('')
const importInput = ref<HTMLInputElement | null>(null)
const completion = computed(() => getCompletion(project))
const gapLevel = computed(() => getGapLevel(completion.value))
const answeredCount = computed(() => getAnsweredCount(project))
const activeQuestion = computed(() => allQuestions.find((item) => item.id === activeQuestionId.value) ?? allQuestions[0])
const questionsForActiveSection = computed(
  () => sections.find((item) => item.id === activeSectionId.value)?.questions ?? [],
)
const activeQuestionIndex = computed(() =>
  questionsForActiveSection.value.findIndex((question) => question.id === activeQuestionId.value),
)
const activeAnswer = computed(() => project.answers[activeQuestionId.value])
const reviewedContext = computed(() =>
  allQuestions
    .filter((question) => question.id !== activeQuestionId.value && project.answers[question.id]?.reviewed)
    .map((question) => ({ title: question.title, answer: project.answers[question.id].markdown })),
)
const aiPayload = computed(() =>
  [
    activeQuestion.value.title,
    activeAnswer.value?.markdown ?? '',
    activeAnswer.value?.unknown ? 'This answer is explicitly marked as not known yet.' : '',
    project.targetDate ? `Target date: ${project.targetDate}` : '',
    chatDraft.value,
    ...chat.value.map((message) => message.content),
    ...reviewedContext.value.flatMap((item) => [item.title, item.answer]),
  ].join('\n'),
)
const sensitiveSignals = computed(() => findSensitiveSignals(aiPayload.value))
const activeAnswerSensitiveSignals = computed(() => findSensitiveSignals(activeAnswer.value.markdown))
const unreviewedSensitiveAnswers = computed(() => getUnreviewedSensitiveAnswers(project))
const reviewedCountForActiveSection = computed(() => {
  const section = sections.find((item) => item.id === activeSectionId.value)
  return section?.questions.filter((question) => project.answers[question.id]?.reviewed).length ?? 0
})

onMounted(() => {
  try {
    const saved = loadSavedProject()
    if (saved.value) {
      const restored = normalizeProject(JSON.parse(saved.value))
      Object.assign(project, restored)
      if (saved.migrated) {
        migrateSavedProject(saved.value)
        notice.value = 'Updated the saved project for discoveryStudio.'
      }
    }
  } catch (error) {
    notice.value = `Could not restore the saved project: ${error instanceof Error ? error.message : 'unknown storage error'}`
  }
  void checkApiStatus()
})

watch(
  project,
  (value) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(value))
    } catch {
      notice.value = 'Autosave is unavailable. Export your project file to avoid losing work.'
    }
  },
  { deep: true },
)

function selectSection(sectionId: string): void {
  activeSectionId.value = sectionId
  const section = sections.find((item) => item.id === sectionId)
  if (section) selectQuestion(section.questions[0].id)
}

function selectQuestion(questionId: string): void {
  activeQuestionId.value = questionId
  chat.value = []
  chatDraft.value = ''
  aiReviewed.value = false
}

function moveQuestion(direction: -1 | 1): void {
  const sectionIndex = sections.findIndex((section) => section.id === activeSectionId.value)
  const nextQuestionIndex = activeQuestionIndex.value + direction
  if (nextQuestionIndex >= 0 && nextQuestionIndex < questionsForActiveSection.value.length) {
    selectQuestion(questionsForActiveSection.value[nextQuestionIndex].id)
    return
  }
  const nextSection = sections[sectionIndex + direction]
  if (!nextSection) return
  activeSectionId.value = nextSection.id
  const nextQuestion = direction === 1 ? nextSection.questions[0] : nextSection.questions[nextSection.questions.length - 1]
  selectQuestion(nextQuestion.id)
}

function updateAnswer(value: string): void {
  const current = project.answers[activeQuestionId.value]
  current.markdown = value
  current.reviewed = false
  current.unknown = false
  current.sensitiveReviewed = false
  aiReviewed.value = false
}

function toggleUnknown(): void {
  activeAnswer.value.unknown = !activeAnswer.value.unknown
  activeAnswer.value.reviewed = false
  notice.value = activeAnswer.value.unknown
    ? 'Recorded as an open question. It remains visible and does not increase discovery coverage.'
    : 'Open-question status cleared. Add and review an answer when ready.'
}

async function checkApiStatus(): Promise<void> {
  try {
    const response = await fetch('/api/health')
    if (!response.ok) {
      aiStatus.value = 'offline'
      return
    }
    const data: unknown = await response.json()
    aiStatus.value =
      typeof data === 'object' && data !== null && 'configured' in data && data.configured === true
        ? 'ready'
        : 'missing-key'
  } catch {
    aiStatus.value = 'offline'
  }
}

const aiStatusLabel = computed(() => {
  if (aiStatus.value === 'ready') return 'Claude is ready through the local Django service.'
  if (aiStatus.value === 'missing-key') return 'Claude API key not configured; discovery works without AI.'
  if (aiStatus.value === 'offline') return 'Django service offline; discovery works without AI.'
  return 'Checking Claude service…'
})

function approveAnswer(): void {
  if (activeAnswerSensitiveSignals.value.length && !activeAnswer.value.sensitiveReviewed) {
    notice.value = 'Review the flagged content and approve it or remove/redact it before marking this answer reviewed.'
    return
  }
  if (activeAnswer.value.unknown) {
    notice.value = 'Resolve this open question before marking an answer reviewed.'
    return
  }
  if (!activeAnswer.value.markdown.trim()) {
    notice.value = 'Add an answer before marking this question reviewed.'
    return
  }
  activeAnswer.value.reviewed = true
  notice.value = 'Answer marked as human-reviewed.'
}

async function copyAnswer(): Promise<void> {
  if (activeAnswerSensitiveSignals.value.length && !activeAnswer.value.sensitiveReviewed) {
    notice.value = 'Review or redact the flagged sensitive content before copying this answer.'
    return
  }
  try {
    await navigator.clipboard.writeText(`### ${activeQuestion.value.title}\n\n${activeAnswer.value.markdown}`)
    notice.value = 'Question artifact copied to the clipboard.'
  } catch {
    notice.value = 'Could not access the clipboard. Select and copy the answer text manually.'
  }
}

function appendAgentAnswer(): void {
  const response = [...chat.value].reverse().find((message) => message.role === 'assistant')?.content
  if (!response) return
  updateAnswer(activeAnswer.value.markdown ? `${activeAnswer.value.markdown.trimEnd()}\n\n${response}` : response)
  notice.value = 'Claude’s response was added as a draft. Review it before marking the answer complete.'
}

async function sendToAgent(): Promise<void> {
  if (!aiReviewed.value) {
    notice.value = 'Review the content and confirm before sending it to Claude.'
    return
  }
  if (isSending.value) return
  isSending.value = true
  notice.value = ''
  const humanApproved = aiReviewed.value
  if (chatDraft.value.trim()) chat.value.push({ role: 'user', content: chatDraft.value.trim() })
  const message = chatDraft.value.trim()
  chatDraft.value = ''
  aiReviewed.value = false
  try {
    const response = await fetch('/api/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        questionId: activeQuestion.value.id,
        question: activeQuestion.value.title,
        instruction: activeQuestion.value.prompt,
        mode: agentMode.value,
        answer: activeAnswer.value.markdown,
        answerUnknown: activeAnswer.value.unknown,
        message,
        history: chat.value,
        context: reviewedContext.value,
        targetDate: project.targetDate,
        model: selectedModel.value,
        humanApproved,
      }),
    })
    const data: unknown = await response.json().catch(() => ({}))
    if (!response.ok) {
      const errorMessage =
        typeof data === 'object' && data !== null && 'error' in data && typeof data.error === 'string'
          ? data.error
          : `Claude request failed (${response.status}).`
      throw new Error(errorMessage)
    }
    if (typeof data !== 'object' || data === null || !('text' in data) || typeof data.text !== 'string') {
      throw new Error('The Claude service returned an unexpected response.')
    }
    chat.value.push({ role: 'assistant', content: data.text })
  } catch (error) {
    notice.value = error instanceof Error ? error.message : 'Could not reach the Claude service.'
    if (message) chat.value.pop()
  } finally {
    isSending.value = false
  }
}

function handleChatInput(event: Event): void {
  chatDraft.value = (event.target as HTMLTextAreaElement).value
  aiReviewed.value = false
}

async function importProject(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (!window.confirm('Importing replaces the project saved in this browser. Export the current project first if you need to keep it.')) {
    input.value = ''
    return
  }
  try {
    const parsed: unknown = JSON.parse(await file.text())
    const imported = normalizeProject(parsed)
    Object.assign(project, imported)
    activeSectionId.value = sections[0].id
    activeQuestionId.value = allQuestions[0].id
    notice.value = 'Project imported. The imported project is now saved in this browser.'
  } catch (error) {
    notice.value = error instanceof Error ? error.message : 'Could not import that project file.'
  } finally {
    event.target instanceof HTMLInputElement && (event.target.value = '')
  }
}

function createNewProject(): void {
  if (!window.confirm('Start a new project? Export the current project first if you need to keep a separate copy.')) return
  Object.assign(project, newProject())
  activeSectionId.value = sections[0].id
  activeQuestionId.value = allQuestions[0].id
  chat.value = []
  notice.value = 'Started a new discovery project.'
}

function clearSavedProject(): void {
  if (!window.confirm('Delete the saved project from this browser? Export it first if you need a copy.')) return
  localStorage.removeItem(storageKey)
  Object.assign(project, newProject())
  activeSectionId.value = sections[0].id
  activeQuestionId.value = allQuestions[0].id
  notice.value = 'Saved browser project deleted.'
}

function canExport(): boolean {
  if (unreviewedSensitiveAnswers.value.length) {
    const count = unreviewedSensitiveAnswers.value.length
    notice.value = `Review or redact flagged sensitive content in ${count} answer${count === 1 ? '' : 's'} before exporting.`
    return false
  }
  return true
}

function handleProjectExport(): void {
  if (canExport()) downloadProject(project)
}

function handlePrdExport(): void {
  if (canExport()) downloadPrd(project)
}

function handleExportZip(): void {
  if (!canExport()) return
  void downloadOpenSpecZip(project).catch((error: unknown) => {
    notice.value = error instanceof Error ? `Could not create ZIP: ${error.message}` : 'Could not create ZIP.'
  })
}
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar" aria-label="Discovery navigation">
      <a class="brand" href="#" aria-label="discoveryStudio home">
        <span class="brand-mark" aria-hidden="true">d</span>
        <span>discovery<span class="brand-light">Studio</span></span>
      </a>

      <div class="project-switcher">
        <span class="eyebrow">CURRENT PROJECT</span>
        <input
          v-model="project.name"
          aria-label="Project name"
          class="project-name-input"
          maxlength="100"
          placeholder="Name this discovery"
        />
        <span class="save-state"><span class="save-dot"></span> Saved in this browser</span>
      </div>

      <nav class="section-nav" aria-label="Discovery stages">
        <span class="eyebrow nav-label">DISCOVERY GUIDE</span>
        <button
          v-for="(section, index) in sections"
          :key="section.id"
          class="nav-item"
          :class="{ active: section.id === activeSectionId }"
          :aria-current="section.id === activeSectionId ? 'step' : undefined"
          @click="selectSection(section.id)"
        >
          <span class="nav-index">{{ String(index + 1).padStart(2, '0') }}</span>
          <span class="nav-copy">
            <span class="nav-title">{{ section.title }}</span>
            <span class="nav-status">{{ getSectionStatus(project, section.id) }}</span>
          </span>
          <span v-if="section.id === activeSectionId" class="nav-chevron" aria-hidden="true">›</span>
        </button>
      </nav>

      <div class="sidebar-bottom">
        <div class="side-meter">
          <div class="side-meter-label"><span>Discovery coverage</span><strong>{{ completion }}%</strong></div>
          <wa-progress-bar :value="completion" label="Discovery coverage"></wa-progress-bar>
          <p>Unanswered questions stay visible. A tight deadline never lowers the discovery bar.</p>
        </div>
        <button class="text-button" @click="createNewProject">＋ New project</button>
        <button class="text-button danger-link" @click="clearSavedProject">Delete browser project</button>
      </div>
    </aside>

    <main class="main-content">
      <header class="topbar">
        <div class="breadcrumb"><span>Discovery</span><span class="crumb-divider">/</span><strong>{{ activeQuestion.title }}</strong></div>
        <div class="top-actions">
          <span class="autosave-note"><span class="save-dot"></span> Autosaved locally</span>
          <input ref="importInput" class="file-picker" hidden aria-hidden="true" tabindex="-1" type="file" accept="application/json,.json" @change="importProject" />
          <wa-button size="s" appearance="outlined" @click="importInput?.click()">Import project</wa-button>
          <wa-button size="s" appearance="outlined" :disabled="unreviewedSensitiveAnswers.length > 0" @click="handleProjectExport">Export project</wa-button>
        </div>
      </header>

      <div v-if="notice" class="notice" role="status">
        <span>{{ notice }}</span>
        <button class="notice-close" aria-label="Dismiss notification" @click="notice = ''">×</button>
      </div>

      <div class="workspace">
        <section class="question-panel" aria-labelledby="question-title">
          <div class="stage-heading">
            <span class="stage-kicker">STAGE {{ String(sections.findIndex((section) => section.id === activeSectionId) + 1).padStart(2, '0') }} <span>/</span> {{ activeSectionId.toUpperCase() }}</span>
            <wa-badge v-if="activeAnswer.reviewed" variant="success" appearance="outlined">Reviewed</wa-badge>
            <wa-badge v-else-if="activeAnswer.unknown" variant="warning" appearance="outlined">Open question</wa-badge>
            <wa-badge v-else-if="activeAnswer.markdown.trim()" variant="warning" appearance="outlined">Draft</wa-badge>
            <wa-badge v-else appearance="outlined">Not started</wa-badge>
          </div>
          <h1 id="question-title">{{ activeQuestion.title }}</h1>
          <p class="question-prompt">{{ activeQuestion.prompt }}</p>

          <div v-if="activeQuestion.id === 'outcome'" class="outcome-nudge">
            <span class="nudge-icon" aria-hidden="true">↗</span>
            <p><strong>Think change, not deliverable.</strong> “Reduce the time it takes to resolve a request” is an outcome. “Build a dashboard” is an output.</p>
          </div>

          <label class="answer-label" :for="`answer-${activeQuestion.id}`">
            YOUR TEAM’S ANSWER
            <span>Markdown supported</span>
          </label>
          <textarea
            :id="`answer-${activeQuestion.id}`"
            class="answer-editor"
            :value="activeAnswer.markdown"
            :placeholder="activeQuestion.placeholder"
            rows="8"
            @input="updateAnswer(($event.target as HTMLTextAreaElement).value)"
          ></textarea>

          <div v-if="activeAnswerSensitiveSignals.length" class="answer-sensitive-warning" role="alert">
            <p>
              <strong>Review sensitive content:</strong> possible {{ activeAnswerSensitiveSignals.join(', ').toLowerCase() }} detected.
              Remove or redact it, or approve keeping it in this project. Detection may miss names and other sensitive information.
            </p>
            <label>
              <input v-model="activeAnswer.sensitiveReviewed" type="checkbox" />
              I reviewed this content and approve keeping it in this project and exports.
            </label>
          </div>

          <div class="answer-footer">
            <span>{{ activeAnswer.markdown.trim() ? `${activeAnswer.markdown.trim().length} characters` : 'No answer yet' }}</span>
            <div class="answer-actions">
              <button class="copy-button" @click="copyAnswer">Copy artifact</button>
              <button class="unknown-button" :class="{ active: activeAnswer.unknown }" :aria-pressed="activeAnswer.unknown" @click="toggleUnknown">
                {{ activeAnswer.unknown ? 'Open question · clear' : 'Record as unknown' }}
              </button>
              <button class="review-button" :class="{ reviewed: activeAnswer.reviewed }" @click="approveAnswer">
                <span aria-hidden="true">{{ activeAnswer.reviewed ? '✓' : '○' }}</span>
                {{ activeAnswer.reviewed ? 'Reviewed by your team' : 'Mark answer reviewed' }}
              </button>
            </div>
          </div>

          <section v-if="activeSectionId === 'data' && activeQuestion.id.includes('diagram')" class="diagram-hint" aria-label="Mermaid diagram guidance">
            <span class="diagram-icon" aria-hidden="true">⌘</span>
            <span>Use <strong>Mermaid</strong> syntax here. These diagrams will be included as source in your PRD and OpenSpec export.</span>
          </section>

          <nav class="question-navigation" aria-label="Question navigation">
            <wa-button size="s" appearance="outlined" :disabled="activeQuestionIndex === 0 && activeSectionId === sections[0].id" @click="moveQuestion(-1)">
              <span slot="start" aria-hidden="true">←</span> Previous
            </wa-button>
            <span>Question {{ activeQuestionIndex + 1 }} of {{ questionsForActiveSection.length }} in this stage</span>
            <wa-button
              size="s"
              appearance="outlined"
              :disabled="activeQuestionIndex === questionsForActiveSection.length - 1 && activeSectionId === sections[sections.length - 1].id"
              @click="moveQuestion(1)"
            >
              {{ activeQuestionIndex === questionsForActiveSection.length - 1 && activeSectionId === sections[sections.length - 1].id ? 'Last question' : 'Next question' }}
              <span slot="end" aria-hidden="true">→</span>
            </wa-button>
          </nav>

          <section class="timeline-card" aria-labelledby="timeline-heading">
            <div class="timeline-icon" aria-hidden="true">◷</div>
            <div class="timeline-copy">
              <h2 id="timeline-heading">Target date <span>Separate from discovery readiness</span></h2>
              <p>A short timeline raises a delivery concern; it never justifies skipping discovery.</p>
              <label class="visually-hidden" for="target-date">Target delivery date</label>
              <input id="target-date" v-model="project.targetDate" type="date" class="date-input" />
              <span v-if="project.targetDate" class="timeline-caveat">Feasibility not assessed — team capacity, scope estimates, and dependencies are not captured.</span>
            </div>
          </section>
        </section>

        <aside class="agent-panel" aria-label="AI discovery assistant">
          <div class="agent-header">
            <div class="agent-avatar" aria-hidden="true"><span>✦</span></div>
            <div>
              <h2>Discovery partner</h2>
              <p>{{ aiStatusLabel }}</p>
            </div>
            <span class="agent-status" :class="aiStatus" :title="aiStatusLabel" aria-hidden="true"></span>
          </div>
          <div class="agent-content">
            <div class="privacy-note">
              <span aria-hidden="true">◈</span>
              <p>Your project stays in this browser unless you choose to send reviewed content to Claude.</p>
            </div>

            <div class="agent-prompt">
              <span class="assistant-label">SUGGESTED STARTER</span>
              <p>{{ agentMode === 'interview' ? activeQuestion.prompt : 'I’ll help turn your notes into a clear Markdown answer, while calling out assumptions and unanswered details.' }}</p>
            </div>

            <div v-if="chat.length" class="chat-history" aria-live="polite">
              <article v-for="(message, index) in chat" :key="index" class="chat-message" :class="message.role">
                <span class="message-role">{{ message.role === 'assistant' ? 'CLAUDE' : 'YOU' }}</span>
                <p>{{ message.content }}</p>
                <button v-if="message.role === 'assistant' && index === chat.length - 1" class="use-answer" @click="appendAgentAnswer">＋ Add to answer</button>
              </article>
            </div>

            <label class="answer-label mode-label" for="agent-mode">HOW SHOULD CLAUDE HELP?</label>
            <select id="agent-mode" v-model="agentMode" class="select-input">
              <option value="interview">Ask me follow-up questions</option>
              <option value="draft">Draft a Markdown answer</option>
            </select>

            <label class="answer-label mode-label" for="model-select">CLAUDE MODEL</label>
            <select id="model-select" v-model="selectedModel" class="select-input">
              <option value="claude-sonnet-4-5">Claude Sonnet 4.5</option>
              <option value="claude-haiku-4-5">Claude Haiku 4.5</option>
              <option value="claude-opus-4-5">Claude Opus 4.5</option>
            </select>

            <label class="chat-input-label" for="chat-input">{{ agentMode === 'interview' ? 'Add context or answer a follow-up' : 'Share notes for your draft' }}</label>
            <textarea
              id="chat-input"
              class="chat-input"
              rows="4"
              :value="chatDraft"
              :placeholder="agentMode === 'interview' ? 'Add what your team already knows…' : 'Paste rough notes; Claude will preserve uncertainty…'"
              @input="handleChatInput"
            ></textarea>

            <details class="context-review">
              <summary>Review project context that will be sent</summary>
              <article v-if="project.targetDate" class="timeline-context">
                <strong>Target date (timeline context only)</strong>
                <p>{{ project.targetDate }}</p>
              </article>
              <div v-if="reviewedContext.length" class="context-list">
                <article v-for="item in reviewedContext" :key="item.title">
                  <strong>{{ item.title }}</strong>
                  <p>{{ item.answer }}</p>
                </article>
              </div>
              <p v-else class="empty-context">No other reviewed answers will be sent.</p>
              <p class="context-current">The current question, answer, and conversation above are also included.</p>
            </details>

            <div class="review-approval">
              <label class="approval-label">
                <input v-model="aiReviewed" type="checkbox" />
                <span>
                  {{
                    sensitiveSignals.length
                      ? 'I reviewed these flagged details and explicitly choose to send them to Claude.'
                      : 'I reviewed and approve sending this content and the project context shown above to Claude.'
                  }}
                </span>
              </label>
              <p v-if="sensitiveSignals.length" class="sensitivity-alert" role="alert">
                <strong>Review before sending:</strong> possible {{ sensitiveSignals.join(', ').toLowerCase() }} detected. Remove or redact it, or confirm your review above. Detection is imperfect; names and sensitive information may not be detected.
              </p>
              <p v-else class="sensitivity-hint">Check for personal or sensitive data, including names. Automated detection is not comprehensive.</p>
            </div>

            <wa-button class="send-button" variant="brand" :disabled="isSending || !aiReviewed" @click="sendToAgent">
              {{ isSending ? 'Thinking…' : chat.length ? 'Send to Claude' : agentMode === 'interview' ? 'Start with Claude' : 'Draft with Claude' }}
              <span slot="end" aria-hidden="true">↗</span>
            </wa-button>
            <p class="agent-disclaimer">AI drafts can be wrong. A human must review every answer before it counts toward coverage.</p>
          </div>
        </aside>
      </div>

      <footer class="bottom-bar">
        <div class="bottom-progress">
          <div class="progress-label"><strong>{{ completion }}%</strong><span>discovery coverage</span></div>
          <div class="progress-meter"><span :style="{ width: `${completion}%` }"></span></div>
          <span class="risk-label" :class="gapLevel.toLowerCase().replace(' ', '-')">{{ gapLevel }} gap level</span>
          <span class="answer-count">{{ answeredCount }} / {{ allQuestions.length }} answered · {{ reviewedCountForActiveSection }} reviewed in this stage</span>
        </div>
        <span v-if="unreviewedSensitiveAnswers.length" class="export-warning" role="status">
          Review or redact sensitive content to enable exports: {{ unreviewedSensitiveAnswers.map((item) => item.question).join('; ') }}
        </span>
        <div class="export-actions">
          <wa-button size="s" appearance="outlined" :disabled="unreviewedSensitiveAnswers.length > 0" @click="handlePrdExport">Download PRD</wa-button>
          <wa-button size="s" variant="brand" :disabled="unreviewedSensitiveAnswers.length > 0" @click="handleExportZip">PRD + OpenSpec ZIP <span slot="end" aria-hidden="true">↓</span></wa-button>
        </div>
      </footer>
    </main>
  </div>
</template>
