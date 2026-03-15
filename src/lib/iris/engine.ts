import Anthropic from '@anthropic-ai/sdk'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import type { Persona } from '@/types/database'

let _anthropic: Anthropic | null = null

function getAnthropicKey(): string {
  // process.env may have an empty ANTHROPIC_API_KEY from the shell,
  // which prevents .env.local from overriding it. Read .env.local directly as fallback.
  const envKey = process.env['ANTHROPIC_API_KEY']
  if (envKey && envKey.length > 0) return envKey

  try {
    const envFile = readFileSync(resolve(process.cwd(), '.env.local'), 'utf-8')
    const match = envFile.match(/^ANTHROPIC_API_KEY=(.+)$/m)
    if (match) return match[1].trim()
  } catch {}

  throw new Error('ANTHROPIC_API_KEY not found in env or .env.local')
}

function getClient(): Anthropic {
  if (!_anthropic) {
    _anthropic = new Anthropic({
      apiKey: getAnthropicKey(),
    })
  }
  return _anthropic
}

const MODEL = 'claude-sonnet-4-20250514'

/**
 * IRIS — Content Rewriting Engine
 *
 * Two modes:
 * Mode A: Write as Daniel Ng (default persona)
 * Mode B: Write as Another Persona (custom voice fingerprint)
 */

/**
 * Rewrite scraped content using a persona's voice fingerprint.
 */
export async function rewriteContent(
  originalText: string,
  persona: Persona,
  context?: { source_page?: string; engagement_score?: number }
): Promise<string> {
  const systemPrompt = buildPersonaSystemPrompt(persona)

  const userPrompt = `Below is a post scraped from a content creator's Facebook page.
${context?.source_page ? `Source: ${context.source_page}` : ''}
${context?.engagement_score ? `Engagement score: ${context.engagement_score}` : ''}

---ORIGINAL POST---
${originalText}
---END---

Rewrite this post in my voice. Keep the core insight but make it mine.
- Extract the key lesson or truth
- Reframe it through my lens and experience
- Use my writing structure and language style
- Make it relevant to my audience
- Do NOT copy the original — transform it
- Output ONLY the rewritten post, nothing else`

  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 1500,
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
  })

  const textBlock = response.content.find((b) => b.type === 'text')
  return textBlock?.text || ''
}

/**
 * Extract a voice fingerprint from 3-5 sample posts.
 */
export async function extractVoiceFingerprint(
  samplePosts: string[],
  personaName: string
): Promise<{
  voice_fingerprint: Persona['voice_fingerprint']
  description: string
}> {
  const postsText = samplePosts
    .map((post, i) => `---POST ${i + 1}---\n${post}\n---END---`)
    .join('\n\n')

  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 2000,
    system: `You are IRIS, a writing pattern analyst. You analyse sample posts to extract a voice fingerprint — the DNA of how someone writes.

You must return a JSON object with exactly these fields:
{
  "language_ratio": "e.g. 70% Mandarin, 30% English",
  "structure": "how they structure posts — line length, formatting, opening/closing patterns",
  "tone": "their emotional/authority tone — e.g. motivational, analytical, raw, mentor-like",
  "emotion": "emotional arc — e.g. vulnerable then strong, always positive, dry humor",
  "topics": ["list", "of", "common", "topics"],
  "audience": "who they seem to write for",
  "favourite_phrases": ["recurring", "phrases", "or", "words"],
  "description": "One-line description of this writer's style"
}

Be specific and precise. Base everything on the actual sample posts provided.
Return ONLY the JSON object, no markdown fences, no explanation.`,
    messages: [
      {
        role: 'user',
        content: `Analyse these ${samplePosts.length} posts from "${personaName}" and extract their voice fingerprint:\n\n${postsText}`,
      },
    ],
  })

  const textBlock = response.content.find((b) => b.type === 'text')
  const rawText = textBlock?.text || '{}'

  try {
    const parsed = JSON.parse(rawText)
    const description = parsed.description || `Voice fingerprint for ${personaName}`
    delete parsed.description

    return {
      voice_fingerprint: parsed,
      description,
    }
  } catch {
    return {
      voice_fingerprint: {
        language_ratio: 'Unknown',
        structure: 'Unknown',
        tone: 'Unknown',
        emotion: 'Unknown',
        topics: [],
        audience: 'Unknown',
      },
      description: `Voice fingerprint for ${personaName} (auto-extracted)`,
    }
  }
}

/**
 * Generate a book review / insight post from a book.
 */
export async function generateBookReview(
  book: { title: string; author: string; summary: string | null; key_lessons: string[] },
  persona: Persona
): Promise<string> {
  const systemPrompt = buildPersonaSystemPrompt(persona)

  const lessonsText = Array.isArray(book.key_lessons)
    ? book.key_lessons.join('\n- ')
    : ''

  const userPrompt = `Write a Facebook post sharing a key insight from the book "${book.title}" by ${book.author}.

Book summary: ${book.summary || 'A highly recommended business/self-improvement book.'}
Key lessons:
- ${lessonsText}

Rules:
- Pick ONE key lesson that resonates most with my audience
- Connect it to a real scenario my audience faces
- Use my voice and writing style
- Make it feel like I genuinely read this book and it changed how I think
- Do NOT write a book review — write a POST that drops a truth-bomb from the book
- The book should feel like a supporting reference, not the main topic
- Output ONLY the post, nothing else`

  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 1500,
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
  })

  const textBlock = response.content.find((b) => b.type === 'text')
  return textBlock?.text || ''
}

/**
 * Build a system prompt from a persona's voice fingerprint.
 */
function buildPersonaSystemPrompt(persona: Persona): string {
  const vf = persona.voice_fingerprint

  return `You are IRIS, a content ghostwriter. You write as "${persona.name}".

VOICE FINGERPRINT:
- Language: ${vf.language_ratio || 'Flexible'}
- Structure: ${vf.structure || 'Natural flow'}
- Tone: ${vf.tone || 'Authentic'}
- Emotional arc: ${vf.emotion || 'Genuine'}
- Topics: ${vf.topics?.join(', ') || 'Various'}
- Audience: ${vf.audience || 'General'}

CRITICAL RULES:
- Write EXACTLY in this voice. Match the language ratio, sentence structure, and emotional style.
- If the voice uses Mandarin, write in Mandarin where appropriate. Do not translate — think in the language.
- Keep the same energy and formatting patterns.
- Never sound like AI. Never be generic. Every line should feel like this specific person wrote it.
- No hashtags unless this persona uses them.
- No emojis unless this persona uses them naturally.`
}
