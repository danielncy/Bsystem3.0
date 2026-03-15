import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import {
  buildImagePrompt,
  extractHook,
  generateImages,
  interpretFeedback,
  overlayText,
  STYLE_TEMPLATES,
  type StyleTemplateKey,
} from '@/lib/muse/engine'

export const maxDuration = 120

/**
 * MUSE Chat — Interactive Image Generation
 * POST /api/muse/chat
 *
 * Supports iterative generation with feedback interpretation and teacher tips.
 *
 * Body: {
 *   caption: string,
 *   userMessage: string,         — empty string on first generation
 *   sessionMemory: object,       — accumulated session state
 *   generated_content_id?: string
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const {
      caption,
      userMessage,
      sessionMemory,
      generated_content_id,
    } = await request.json()

    if (!caption) {
      return NextResponse.json({ error: 'caption is required' }, { status: 400 })
    }

    let templateKey: StyleTemplateKey = sessionMemory?.currentTemplate || 'bold-text-dark'
    let customParams: Record<string, string> = sessionMemory?.customParams || {}
    let hookText: string = sessionMemory?.hookText || ''
    let teacherReasoning = ''
    let teacherTip = ''

    // First generation: extract hook, use default template, generate teacher intro
    if (!userMessage) {
      hookText = await extractHook(caption)

      const templateName = STYLE_TEMPLATES[templateKey]?.name || templateKey
      teacherReasoning = `默认使用「${templateName}」风格，深色背景配白色大字最抓眼球`
      teacherTip = '生成后可以告诉我想调整什么，比如"换街头感"或"背景再暗一点"'
    } else {
      // Subsequent generation: interpret feedback via Claude
      const feedback = await interpretFeedback(caption, userMessage, {
        currentTemplate: templateKey,
        customParams,
        hookText,
        feedbackHistory: sessionMemory?.feedbackHistory || [],
        templateHistory: sessionMemory?.templateHistory || [],
        generationCount: sessionMemory?.generationCount || 1,
      })

      templateKey = feedback.templateKey
      customParams = feedback.customParams
      if (feedback.hookText) {
        hookText = feedback.hookText
      }
      teacherReasoning = feedback.teacherReasoning
      teacherTip = feedback.teacherTip
    }

    // Build prompt and generate backgrounds
    if (!(templateKey in STYLE_TEMPLATES)) {
      templateKey = 'bold-text-dark'
    }

    const prompt = buildImagePrompt(templateKey, caption, customParams)
    const backgrounds = await generateImages(prompt, 3)

    if (backgrounds.length === 0) {
      return NextResponse.json(
        { error: '图片生成失败 — Gemini 未返回图片' },
        { status: 500 }
      )
    }

    // Overlay hook text onto each background
    const textStyle = ['bold-text-dark', 'real-world-text'].includes(templateKey)
      ? 'light-on-dark' as const
      : 'dark-on-light' as const

    const finalImages = await Promise.all(
      backgrounds
        .filter(bg => bg.mimeType.startsWith('image/'))
        .map(bg => overlayText(bg.base64, hookText, textStyle))
    )

    if (finalImages.length === 0) {
      return NextResponse.json(
        { error: '图片生成失败 — 文字叠加失败' },
        { status: 500 }
      )
    }

    // Update DB if linked
    if (generated_content_id) {
      const supabase = createServerClient()
      await supabase
        .from('generated_content')
        .update({
          image_prompt: prompt,
          style_template: templateKey,
        })
        .eq('id', generated_content_id)
    }

    return NextResponse.json({
      success: true,
      images: finalImages.map((img, i) => ({
        variant: i + 1,
        data_url: `data:${img.mimeType};base64,${img.base64}`,
        mime_type: img.mimeType,
      })),
      hookText,
      templateKey,
      promptUsed: prompt,
      teacherTip: {
        reasoning: teacherReasoning,
        tip: teacherTip,
      },
    })
  } catch (error) {
    console.error('MUSE chat error:', error)
    return NextResponse.json(
      { error: '图片生成失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
