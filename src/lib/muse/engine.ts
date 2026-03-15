import Anthropic from '@anthropic-ai/sdk'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { STYLE_TEMPLATES, type StyleTemplateKey } from './templates'

// Re-export for convenience
export { STYLE_TEMPLATES, type StyleTemplateKey } from './templates'

function readEnvKey(key: string): string {
  const val = process.env[key]
  if (val && val.length > 0) return val

  try {
    const envFile = readFileSync(resolve(process.cwd(), '.env.local'), 'utf-8')
    const match = envFile.match(new RegExp(`^${key}=(.+)$`, 'm'))
    if (match) return match[1].trim()
  } catch {}

  throw new Error(`${key} not found in env or .env.local`)
}

let _anthropic: Anthropic | null = null
function getAnthropicClient(): Anthropic {
  if (!_anthropic) {
    _anthropic = new Anthropic({ apiKey: readEnvKey('ANTHROPIC_API_KEY') })
  }
  return _anthropic
}

let _genAI: GoogleGenerativeAI | null = null
function getGenAI(): GoogleGenerativeAI {
  if (!_genAI) {
    _genAI = new GoogleGenerativeAI(readEnvKey('GOOGLE_AI_API_KEY'))
  }
  return _genAI
}

export interface ImageAnalysis {
  style_type: string
  colour_mood: string
  text_style: string
  composition: string
  matched_template: StyleTemplateKey
  confidence: number
  description: string
}

/**
 * MUSE Step 1: Analyse a scraped image using Claude Vision.
 * Identifies style, colour mood, text style, composition.
 * Maps to one of the 5 style templates.
 */
export async function analyseImage(imageUrl: string): Promise<ImageAnalysis> {
  const templateDescriptions = Object.entries(STYLE_TEMPLATES)
    .map(([key, t]) => `- "${key}": ${t.description}`)
    .join('\n')

  const response = await getAnthropicClient().messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1000,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: { type: 'url', url: imageUrl },
          },
          {
            type: 'text',
            text: `Analyse this social media image and classify its visual style.

Return a JSON object with these fields:
{
  "style_type": "overall visual category (e.g. typography poster, comparison graphic, photography, quote card, infographic)",
  "colour_mood": "dominant colours and mood (e.g. dark moody, clean white, warm earthy)",
  "text_style": "how text appears — font style, size, placement (e.g. large bold centered, small caption bottom)",
  "composition": "layout description (e.g. centered single element, two columns, full bleed photo)",
  "matched_template": "best matching template key from the list below",
  "confidence": 0.0 to 1.0,
  "description": "one-line summary of the image style"
}

Available templates:
${templateDescriptions}

Return ONLY the JSON object, no markdown fences.`,
          },
        ],
      },
    ],
  })

  const textBlock = response.content.find((b) => b.type === 'text')
  const rawText = textBlock?.text || '{}'

  try {
    const parsed = JSON.parse(rawText) as ImageAnalysis
    if (!(parsed.matched_template in STYLE_TEMPLATES)) {
      parsed.matched_template = 'bold-text-dark'
    }
    return parsed
  } catch {
    return {
      style_type: 'unknown',
      colour_mood: 'unknown',
      text_style: 'unknown',
      composition: 'unknown',
      matched_template: 'bold-text-dark',
      confidence: 0,
      description: 'Analysis failed — using default template',
    }
  }
}

/**
 * MUSE Step 2: Extract a short attention-grabbing hook from the caption.
 * Returns 3-6 Chinese characters that capture the core message.
 */
export async function extractHook(caption: string): Promise<string> {
  const response = await getAnthropicClient().messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 50,
    messages: [{
      role: 'user',
      content: `From this social media post, extract a SHORT attention-grabbing hook phrase in Chinese.
Must be 3-6 Chinese characters ONLY. Think: what would make someone stop scrolling?
Examples of good hooks: "别等了", "你的机会", "醒醒吧", "不可替代", "残酷真相"

Post: ${caption}

Output ONLY the hook phrase, nothing else.`,
    }],
  })
  const textBlock = response.content.find((b) => b.type === 'text')
  return textBlock?.text?.trim() || '别错过'
}

/**
 * MUSE Step 3: Build an image generation prompt from template + caption.
 * Uses a short hook phrase (3-6 chars) for the image text — NOT the full caption.
 */
export function buildImagePrompt(
  templateKey: StyleTemplateKey,
  caption: string,
  customParams?: Record<string, string>
): string {
  // Generate background images with NO text — AI cannot render Chinese characters.
  // User adds text in Canva for full font control.
  const basePrompts: Record<StyleTemplateKey, string> = {
    'bold-text-dark': `Create a 1080x1080 social media background image. Dark, gritty, textured surface — concrete wall, rusted metal, or industrial texture. NO TEXT, NO WORDS, NO LETTERS, NO CHARACTERS anywhere in the image. Dramatic lighting, moody atmosphere. The center area should be relatively clear for text to be added later. Dark tones with subtle warm or cool accents.`,
    'object-comparison': `Create a 1080x1080 social media image. Clean white background with a clear visual dividing line down the middle. On the left, show a visual metaphor for struggle or the wrong way. On the right, show success or the right way. Related to: "${caption}". NO TEXT, NO WORDS, NO LETTERS anywhere. Pure visual storytelling.`,
    'real-world-text': `Create a 1080x1080 cinematic street photography image. Urban scene — could be a hallway, street, building facade, or window. Moody atmospheric lighting with depth of field. NO TEXT, NO WORDS, NO SIGNS with text, NO LETTERS anywhere in the image. Leave a clear area in the composition where text could be overlaid. Professional photography look.`,
    'clean-quote-card': `Create a 1080x1080 minimalist background. Soft white, cream, or very light gradient. Subtle abstract elements — maybe a gentle shadow, soft geometric shapes, or delicate texture. NO TEXT, NO WORDS, NO LETTERS anywhere. Premium, elegant, clean. Perfect blank canvas for overlaying a quote.`,
    'diagram-infographic': `Create a 1080x1080 background with subtle hand-drawn sketch elements. Light paper-like background with faint arrows, circles, dotted lines, and simple icons scattered around the edges. NO TEXT, NO WORDS, NO LETTERS, NO NUMBERS anywhere. The center should be clear. Educational, approachable aesthetic.`,
  }

  let prompt = basePrompts[templateKey]

  if (customParams) {
    if (customParams.background_style) {
      prompt += ` Background style: ${customParams.background_style}.`
    }
    if (customParams.text_size) {
      prompt += ` Text size: ${customParams.text_size}.`
    }
    if (customParams.colour_mood) {
      prompt += ` Colour mood: ${customParams.colour_mood}.`
    }
    if (customParams.composition) {
      prompt += ` Composition: ${customParams.composition}.`
    }
  }

  return prompt
}

/**
 * MUSE Step 3: Generate images using Gemini.
 * Uses gemini-2.0-flash-exp for image generation.
 * Returns variants as base64 data.
 */
export async function generateImages(
  prompt: string,
  numberOfVariants: number = 3
): Promise<Array<{ base64: string; mimeType: string }>> {
  const results: Array<{ base64: string; mimeType: string }> = []
  const model = getGenAI().getGenerativeModel({
    model: 'gemini-2.5-flash-image',
    generationConfig: {
      // @ts-expect-error -- responseModalities is supported but not yet in types
      responseModalities: ['TEXT', 'IMAGE'],
    },
  })

  for (let i = 0; i < numberOfVariants; i++) {
    try {
      const variantPrompt =
        i === 0
          ? prompt
          : `${prompt} (Variant ${i + 1}: slightly different layout and colour treatment)`

      const result = await model.generateContent(variantPrompt)
      const response = result.response

      // Check for inline image data in response parts
      if (response.candidates?.[0]?.content?.parts) {
        for (const part of response.candidates[0].content.parts) {
          if (part.inlineData) {
            results.push({
              base64: part.inlineData.data,
              mimeType: part.inlineData.mimeType || 'image/png',
            })
            break
          }
        }
      }

      // If no inline image, store the text response as a refined prompt
      if (results.length <= i) {
        const text = response.text()
        if (text) {
          results.push({
            base64: Buffer.from(text).toString('base64'),
            mimeType: 'text/plain',
          })
        }
      }
    } catch (error) {
      console.error(`MUSE generation variant ${i + 1} failed:`, error)
    }
  }

  return results
}

/**
 * MUSE Step 4: Overlay hook text onto a background image.
 * Uses Sharp to composite SVG text — renders Chinese perfectly.
 */
export async function overlayText(
  imageBase64: string,
  hookText: string,
  style: 'light-on-dark' | 'dark-on-light' = 'light-on-dark'
): Promise<{ base64: string; mimeType: string }> {
  const sharp = (await import('sharp')).default
  const imgBuffer = Buffer.from(imageBase64, 'base64')

  // Get image dimensions
  const metadata = await sharp(imgBuffer).metadata()
  const width = metadata.width || 1080
  const height = metadata.height || 1080

  // Calculate font size based on hook length
  const charCount = hookText.length
  const fontSize = charCount <= 3 ? Math.floor(width * 0.22) : charCount <= 5 ? Math.floor(width * 0.16) : Math.floor(width * 0.12)

  const textColor = style === 'light-on-dark' ? '#FFFFFF' : '#1a1a1a'
  const shadowColor = style === 'light-on-dark' ? 'rgba(0,0,0,0.7)' : 'rgba(255,255,255,0.5)'

  const svgText = `
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="shadow" x="-5%" y="-5%" width="110%" height="110%">
          <feDropShadow dx="3" dy="3" stdDeviation="6" flood-color="${shadowColor}" />
        </filter>
      </defs>
      <text
        x="50%" y="50%"
        text-anchor="middle"
        dominant-baseline="central"
        font-family="PingFang SC, Hiragino Sans GB, Microsoft YaHei, Noto Sans CJK SC, sans-serif"
        font-size="${fontSize}"
        font-weight="900"
        fill="${textColor}"
        filter="url(#shadow)"
        letter-spacing="0.05em"
      >${escapeXml(hookText)}</text>
    </svg>`

  const result = await sharp(imgBuffer)
    .composite([{ input: Buffer.from(svgText), top: 0, left: 0 }])
    .png()
    .toBuffer()

  return {
    base64: result.toString('base64'),
    mimeType: 'image/png',
  }
}

/**
 * MUSE Chat: Interpret user feedback and decide how to adjust generation.
 * Returns new template/params + a teacher tip.
 */
export async function interpretFeedback(
  caption: string,
  userMessage: string,
  sessionMemory: {
    currentTemplate: StyleTemplateKey
    customParams: Record<string, string>
    hookText: string
    feedbackHistory: string[]
    templateHistory: StyleTemplateKey[]
    generationCount: number
  }
): Promise<{
  templateKey: StyleTemplateKey
  customParams: Record<string, string>
  hookText: string | null
  teacherReasoning: string
  teacherTip: string
}> {
  const templateDescriptions = Object.entries(STYLE_TEMPLATES)
    .map(([key, t]) => `- ${key}: ${t.name} — ${t.description}`)
    .join('\n')

  const response = await getAnthropicClient().messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 500,
    messages: [{
      role: 'user',
      content: `You are MUSE, a visual design assistant for Chinese social media content.

The user is iterating on image generation for this post:
"${caption}"

Session history:
- Templates tried: ${sessionMemory.templateHistory.join(', ') || 'none'}
- Previous feedback: ${sessionMemory.feedbackHistory.join(' → ') || 'none'}
- Current template: ${sessionMemory.currentTemplate}
- Current hook text: ${sessionMemory.hookText}
- Current custom params: ${JSON.stringify(sessionMemory.customParams)}
- Generation round: ${sessionMemory.generationCount}

User's new feedback: "${userMessage}"

Based on the feedback, decide:
1. Should the template change? If so, which one?
2. What custom_params should be adjusted? (background_style, colour_mood, composition)
3. Should the hook text change? If so, what's the new hook (3-6 Chinese chars)? If not, set to null.
4. Write a 1-sentence reasoning in Chinese explaining why you chose this approach.
5. Write a 1-sentence practical tip in Chinese for getting better results next time.

Available templates:
${templateDescriptions}

Return ONLY a JSON object:
{
  "templateKey": "bold-text-dark",
  "customParams": { "colour_mood": "darker, more contrast" },
  "hookText": null,
  "teacherReasoning": "...",
  "teacherTip": "..."
}`,
    }],
  })

  const textBlock = response.content.find((b) => b.type === 'text')
  const rawText = textBlock?.text || '{}'

  try {
    const parsed = JSON.parse(rawText)
    if (parsed.templateKey && !(parsed.templateKey in STYLE_TEMPLATES)) {
      parsed.templateKey = sessionMemory.currentTemplate
    }
    return {
      templateKey: parsed.templateKey || sessionMemory.currentTemplate,
      customParams: parsed.customParams || sessionMemory.customParams,
      hookText: parsed.hookText || null,
      teacherReasoning: parsed.teacherReasoning || '根据你的反馈进行了调整',
      teacherTip: parsed.teacherTip || '试试用更具体的描述来获得更好的效果',
    }
  } catch {
    return {
      templateKey: sessionMemory.currentTemplate,
      customParams: sessionMemory.customParams,
      hookText: null,
      teacherReasoning: '无法解析反馈，使用当前设置重新生成',
      teacherTip: '试试更简洁的描述，比如"更暗"或"换街头感"',
    }
  }
}

function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
