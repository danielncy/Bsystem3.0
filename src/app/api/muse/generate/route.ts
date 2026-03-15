import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { buildImagePrompt, extractHook, generateImages, overlayText, type StyleTemplateKey, STYLE_TEMPLATES } from '@/lib/muse/engine'

export const maxDuration = 120 // Image generation can take time

/**
 * MUSE — Image Generation (Full Pipeline)
 * POST /api/muse/generate
 *
 * Pipeline:
 * 1. Extract short hook text (3-6 Chinese chars) from caption
 * 2. Generate background image via Gemini (no text)
 * 3. Overlay hook text onto background via Sharp (perfect Chinese rendering)
 *
 * Body: {
 *   caption: string,              — the rewritten caption text
 *   template_key: string,         — one of the 5 style template keys
 *   custom_prompt?: string,       — override: use this prompt instead of template
 *   custom_params?: object,       — override template parameters
 *   generated_content_id?: string — link to generated_content record
 *   variants?: number             — number of variants (default 3)
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const {
      caption,
      template_key,
      custom_prompt,
      custom_params,
      generated_content_id,
      variants = 3,
    } = await request.json()

    if (!caption) {
      return NextResponse.json({ error: 'caption is required' }, { status: 400 })
    }

    const templateKey = (template_key || 'bold-text-dark') as StyleTemplateKey

    // Step 1: Extract short hook text from caption
    const hook = await extractHook(caption)

    // Step 2: Build prompt and generate background images
    let prompt: string
    if (custom_prompt) {
      prompt = custom_prompt
    } else {
      if (!(templateKey in STYLE_TEMPLATES)) {
        return NextResponse.json(
          { error: `Invalid template_key. Valid keys: ${Object.keys(STYLE_TEMPLATES).join(', ')}` },
          { status: 400 }
        )
      }
      prompt = buildImagePrompt(templateKey, caption, custom_params)
    }

    const numVariants = Math.min(Math.max(1, variants), 4)
    const backgrounds = await generateImages(prompt, numVariants)

    if (backgrounds.length === 0) {
      return NextResponse.json(
        { error: 'Image generation failed — no images returned from Gemini' },
        { status: 500 }
      )
    }

    // Step 3: Overlay hook text onto each background
    const textStyle = ['bold-text-dark', 'real-world-text'].includes(templateKey)
      ? 'light-on-dark' as const
      : 'dark-on-light' as const

    const finalImages = await Promise.all(
      backgrounds
        .filter(bg => bg.mimeType.startsWith('image/'))
        .map(bg => overlayText(bg.base64, hook, textStyle))
    )

    if (finalImages.length === 0) {
      return NextResponse.json(
        { error: 'Image generation failed — could not overlay text' },
        { status: 500 }
      )
    }

    // If linked to a generated_content record, update it
    if (generated_content_id) {
      const supabase = createServerClient()
      await supabase
        .from('generated_content')
        .update({
          image_prompt: prompt,
          style_template: template_key || 'custom',
        })
        .eq('id', generated_content_id)
    }

    return NextResponse.json({
      success: true,
      hook_text: hook,
      prompt_used: prompt,
      template_key: template_key || 'custom',
      variants_generated: finalImages.length,
      images: finalImages.map((img, i) => ({
        variant: i + 1,
        data_url: `data:${img.mimeType};base64,${img.base64}`,
        mime_type: img.mimeType,
      })),
    })
  } catch (error) {
    console.error('MUSE generate error:', error)
    return NextResponse.json(
      { error: 'Image generation failed', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
