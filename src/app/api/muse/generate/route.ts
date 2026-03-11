import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { buildImagePrompt, generateImages, type StyleTemplateKey, STYLE_TEMPLATES } from '@/lib/muse/engine'

export const maxDuration = 120 // Image generation can take time

/**
 * MUSE — Image Generation
 * POST /api/muse/generate
 * Body: {
 *   caption: string,              — the rewritten caption text
 *   template_key: string,         — one of the 5 style template keys
 *   custom_prompt?: string,       — override: use this prompt instead of template
 *   custom_params?: object,       — override template parameters
 *   generated_content_id?: string — link to generated_content record
 *   variants?: number             — number of variants (default 3)
 * }
 *
 * Generates image variants using Gemini.
 * Returns: generated images as base64 + the prompt used (so Daniel can tweak).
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

    // Build the prompt
    let prompt: string
    if (custom_prompt) {
      prompt = custom_prompt
    } else {
      const templateKey = (template_key || 'bold-text-dark') as StyleTemplateKey
      if (!(templateKey in STYLE_TEMPLATES)) {
        return NextResponse.json(
          { error: `Invalid template_key. Valid keys: ${Object.keys(STYLE_TEMPLATES).join(', ')}` },
          { status: 400 }
        )
      }
      prompt = buildImagePrompt(templateKey, caption, custom_params)
    }

    // Generate images
    const numVariants = Math.min(Math.max(1, variants), 4)
    const images = await generateImages(prompt, numVariants)

    if (images.length === 0) {
      return NextResponse.json(
        { error: 'Image generation failed — no images returned from Gemini' },
        { status: 500 }
      )
    }

    // If linked to a generated_content record, update it with the prompt
    if (generated_content_id) {
      const supabase = createServerClient()
      await supabase
        .from('generated_content')
        .update({
          image_prompt: prompt,
          style_template: template_key || 'custom',
          generated_image_url: `data:${images[0].mimeType};base64,${images[0].base64.substring(0, 50)}...`, // Store reference
        })
        .eq('id', generated_content_id)
    }

    return NextResponse.json({
      success: true,
      prompt_used: prompt,
      template_key: template_key || 'custom',
      variants_generated: images.length,
      images: images.map((img, i) => ({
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
