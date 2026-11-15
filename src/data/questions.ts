import type { QuestionSection } from '../types'

export const sections: QuestionSection[] = [
  {
    id: 'problem',
    title: 'Understand the problem',
    description: 'Start with the people and need, not a feature or screen.',
    questions: [
      {
        id: 'problem',
        title: 'What problem or opportunity are we addressing?',
        prompt: 'Describe the problem or opportunity in plain language. Avoid proposing a solution yet.',
        placeholder: 'People need to… Today they cannot…',
        required: true,
      },
      {
        id: 'persona',
        title: 'Who has this need?',
        prompt: 'Describe the person or people affected, their role, context, and what you still need to learn about them.',
        placeholder: 'The person with this need is…',
        required: true,
      },
      {
        id: 'impact',
        title: 'How does the problem affect them today?',
        prompt: 'Describe the consequences for the person, their work, and the organization.',
        placeholder: 'This currently causes…',
        required: true,
      },
      {
        id: 'workaround',
        title: 'How do they solve or work around it today?',
        prompt: 'Capture the current process, including manual steps, tools, handoffs, and workarounds.',
        placeholder: 'Today they…',
        required: true,
      },
    ],
  },
  {
    id: 'outcomes',
    title: 'Define outcomes',
    description: 'Describe the change you want to make, not the thing you want to ship.',
    questions: [
      {
        id: 'outcome',
        title: 'What outcome are you trying to achieve?',
        prompt: 'State the desired change for the person or organization. Do not describe a deliverable, feature, or screen.',
        placeholder: 'We want people to be able to…',
        required: true,
      },
      {
        id: 'success',
        title: 'What does success look like?',
        prompt: 'Describe observable changes that would tell the team the problem is meaningfully improved.',
        placeholder: 'We would know this is better when…',
        required: true,
      },
      {
        id: 'leading-measures',
        title: 'What 2–3 leading measures will show you are on track?',
        prompt: 'Suggest two or three early signals tied to the desired outcome. Explain what each signal indicates; do not confuse activity or output with impact.',
        placeholder: '1. Signal — why it matters\n2. Signal — why it matters\n3. Signal — why it matters',
        required: true,
      },
    ],
  },
  {
    id: 'workflow',
    title: 'Map the workflow',
    description: 'Make the real process, handoffs, and exceptions visible.',
    questions: [
      {
        id: 'workflow',
        title: 'What is the current workflow?',
        prompt: 'Describe what triggers the workflow, its steps and participants, and what completion means.',
        placeholder: 'The workflow starts when…',
        required: true,
      },
      {
        id: 'bottlenecks',
        title: 'Where are the bottlenecks or delays?',
        prompt: 'Identify where work waits, repeats, gets lost, or requires unnecessary coordination.',
        placeholder: 'Work slows down when…',
        required: true,
      },
      {
        id: 'exceptions',
        title: 'What exceptions and failure paths need to be handled?',
        prompt: 'Describe important edge cases, rejected or incomplete work, retries, and recovery paths.',
        placeholder: 'When something goes wrong…',
        required: true,
      },
    ],
  },
  {
    id: 'data',
    title: 'Understand the data',
    description: 'Describe the domain before deciding how it appears on screen.',
    questions: [
      {
        id: 'data-sources',
        title: 'What data already exists, and where is its source of truth?',
        prompt: 'List known systems and records, their owners, and any uncertainty about data quality or access.',
        placeholder: 'The data exists in…',
        required: true,
      },
      {
        id: 'objects',
        title: 'What are the domain objects?',
        prompt: 'Name the core things the business works with. For each, briefly explain why it exists.',
        placeholder: 'Object — what it represents\nObject — what it represents',
        required: true,
      },
      {
        id: 'attributes',
        title: 'What attributes matter for each object?',
        prompt: 'List meaningful attributes, who owns them, and important validation or sensitivity needs.',
        placeholder: 'Object: attribute (owner, validation, sensitivity)…',
        required: true,
      },
      {
        id: 'relationships-lifecycle',
        title: 'How do objects relate and change over time?',
        prompt: 'Describe relationships, lifecycle states, valid transitions, and what must be auditable.',
        placeholder: 'A … can have many …\nStates: …',
        required: true,
      },
      {
        id: 'entity-diagram',
        title: 'What does the entity relationship diagram look like?',
        prompt: 'Create a Mermaid erDiagram that captures the domain objects and their relationships. Leave unresolved entities or relationships as comments.',
        placeholder: 'erDiagram\n  %% Describe entities and relationships here',
        required: true,
      },
      {
        id: 'workflow-diagram',
        title: 'Can you map the workflow?',
        prompt: 'Create a Mermaid flowchart that shows the workflow, decisions, handoffs, and important exception paths.',
        placeholder: 'flowchart TD\n  %% Describe workflow steps and decisions here',
        required: true,
      },
    ],
  },
  {
    id: 'rules',
    title: 'Plan for change',
    description: 'Find the rules and content that should evolve without a front-end rebuild.',
    questions: [
      {
        id: 'changeable-rules',
        title: 'Which rules, content, or training change frequently?',
        prompt: 'Identify likely future changes and distinguish data or configuration changes from code and schema changes.',
        placeholder: 'Changes we expect include…',
        required: true,
      },
      {
        id: 'change-governance',
        title: 'Who can change them, and what governance is needed?',
        prompt: 'Describe roles, permissions, approvals, version history, effective dates, and rollback needs.',
        placeholder: 'Changes should be made by…',
        required: true,
      },
      {
        id: 'integrations',
        title: 'What systems, integrations, and permissions are involved?',
        prompt: 'Capture external systems, data flows, identity/authorization needs, and known constraints.',
        placeholder: 'This solution must work with…',
        required: true,
      },
      {
        id: 'constraints',
        title: 'What constraints cannot change?',
        prompt: 'Record policy, technical, operational, accessibility, privacy, and organizational constraints.',
        placeholder: 'We must… / We cannot…',
        required: true,
      },
    ],
  },
]

export const allQuestions = sections.flatMap((section) => section.questions)
