import Anthropic from '@anthropic-ai/sdk'
import { GoogleGenerativeAI } from '@google/generative-ai'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
})

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY!)

// The 5 style templates
export const STYLE_TEMPLATES = {
  'bold-text-dark': {
    name: 'Bold Text Dark',
    description: 'Large bold text on gritty dark/textured background with small signature bottom right',
  },
  'object-comparison': {
    name: 'Object Comparison',
    description: 'Two objects side by side on clean white background with bold labels',
  },
  'real-world-text': {
    name: 'Real World Text',
    description: 'Street photography with text found in real environment, cinematic mood',
  },
  'clean-quote-card': {
    name: 'Clean Quote Card',
    description: 'White or light background with single quote, clean typography, small logo',
  },
  'diagram-infographic': {
    name: 'Diagram Infographic',
    description: 'Simple diagram or chart with hand-drawn aesthetic, educational and shareable',
  },
} as const

export type StyleTemplateKey = keyof typeof STYLE_TEMPLATES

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

  const response = await anthropic.messages.create({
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
 * MUSE Step 2: Build an image generation prompt from template + caption.
 */
export function buildImagePrompt(
  templateKey: StyleTemplateKey,
  caption: string,
  customParams?: Record<string, string>
): string {
  const basePrompts: Record<StyleTemplateKey, string> = {
    'bold-text-dark': `Create a social media image with large bold text on a dark, gritty, textured background. The text reads: "${caption}". Text in white or bright contrast colour. Small signature watermark bottom right. Powerful and attention-grabbing. The text should be in Mandarin/Chinese characters mixed with some English.`,
    'object-comparison': `Create a social media image showing two contrasting concepts side by side on a clean white background. The comparison illustrates: "${caption}". Bold labels above each side. Symmetrical, clean layout. Text in Mandarin/Chinese characters.`,
    'real-world-text': `Create a cinematic street photography style image where the message "${caption}" appears naturally in the real-world environment — on a sign, wall, or urban surface. Atmospheric mood with natural lighting and depth of field. Text in Mandarin/Chinese characters.`,
    'clean-quote-card': `Create a minimalist quote card with a white or soft light background. Feature the quote: "${caption}" in clean, elegant typography. Small logo or brand mark at bottom. Premium, shareable design. Text in Mandarin/Chinese characters.`,
    'diagram-infographic': `Create an educational infographic with a hand-drawn sketch aesthetic that illustrates: "${caption}". Use clean background with hand-drawn lines, arrows, and simple icons. Labels in Mandarin/Chinese characters. Approachable and shareable.`,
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
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.0-flash-exp',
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
