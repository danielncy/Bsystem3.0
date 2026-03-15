import type { StyleTemplateKey } from '@/lib/muse/templates'

// Every item in the MUSE chat thread
export type MuseMessage =
  | MuseSystemMessage
  | MuseImageMessage
  | MuseUserMessage
  | MuseTeacherTip

export interface MuseSystemMessage {
  type: 'system'
  text: string
  timestamp: number
}

export interface MuseImageMessage {
  type: 'images'
  images: Array<{
    variant: number
    dataUrl: string
    mimeType: string
  }>
  hookText: string
  templateKey: StyleTemplateKey
  promptUsed: string
  timestamp: number
}

export interface MuseUserMessage {
  type: 'user'
  text: string
  timestamp: number
}

export interface MuseTeacherTip {
  type: 'teacher'
  tip: string
  reasoning: string
  timestamp: number
}

// Session memory — accumulated across the conversation
export interface MuseSessionMemory {
  caption: string
  hookText: string
  currentTemplate: StyleTemplateKey
  customParams: Record<string, string>
  generationCount: number
  feedbackHistory: string[]
  templateHistory: StyleTemplateKey[]
}
