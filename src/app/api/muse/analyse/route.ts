import { NextRequest, NextResponse } from 'next/server'
import { analyseImage } from '@/lib/muse/engine'

export const maxDuration = 30

/**
 * MUSE — Image Analysis
 * POST /api/muse/analyse
 * Body: { image_url: string }
 *
 * Analyses a scraped image using Claude Vision.
 * Returns: style type, colour mood, text style, composition,
 * matched template, confidence score.
 */
export async function POST(request: NextRequest) {
  try {
    const { image_url } = await request.json()

    if (!image_url) {
      return NextResponse.json({ error: 'image_url is required' }, { status: 400 })
    }

    const analysis = await analyseImage(image_url)

    return NextResponse.json({
      success: true,
      analysis,
    })
  } catch (error) {
    console.error('MUSE analyse error:', error)
    return NextResponse.json(
      { error: 'Image analysis failed', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
