import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { extractVoiceFingerprint } from '@/lib/iris/engine'

export const maxDuration = 60

/**
 * IRIS — Persona Extraction
 * POST /api/iris/extract-persona
 * Body: {
 *   name: string,
 *   sample_posts: string[]  (3-5 sample posts)
 * }
 *
 * Analyses writing patterns from sample posts and creates a new persona.
 * Extracts: language ratio, sentence length, emotional tone,
 * favourite phrases, posting structure, topics.
 */
export async function POST(request: NextRequest) {
  try {
    const { name, sample_posts } = await request.json()

    if (!name) {
      return NextResponse.json({ error: 'Persona name is required' }, { status: 400 })
    }

    if (!sample_posts || !Array.isArray(sample_posts) || sample_posts.length < 3) {
      return NextResponse.json(
        { error: 'At least 3 sample posts are required' },
        { status: 400 }
      )
    }

    if (sample_posts.length > 10) {
      return NextResponse.json(
        { error: 'Maximum 10 sample posts allowed' },
        { status: 400 }
      )
    }

    // Extract voice fingerprint using IRIS
    const { voice_fingerprint, description } = await extractVoiceFingerprint(
      sample_posts,
      name
    )

    const supabase = createServerClient()

    // Save new persona
    const { data: persona, error: saveError } = await supabase
      .from('personas')
      .insert({
        name,
        description,
        voice_fingerprint,
        sample_posts,
        is_active: false, // Don't auto-activate — Daniel toggles manually
      })
      .select()
      .single()

    if (saveError) {
      return NextResponse.json(
        { error: 'Failed to save persona', details: saveError.message },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      persona,
    })
  } catch (error) {
    console.error('IRIS extract-persona error:', error)
    return NextResponse.json(
      { error: 'Persona extraction failed', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
