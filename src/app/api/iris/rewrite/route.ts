import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { rewriteContent } from '@/lib/iris/engine'

export const maxDuration = 60

/**
 * IRIS — Content Rewrite
 * POST /api/iris/rewrite
 * Body: {
 *   scraped_post_id: string,
 *   persona_id?: string  (uses active persona if not provided)
 * }
 *
 * Rewrites a scraped post using the selected persona's voice.
 * Saves result to generated_content table.
 */
export async function POST(request: NextRequest) {
  try {
    const { scraped_post_id, persona_id } = await request.json()

    if (!scraped_post_id) {
      return NextResponse.json({ error: 'scraped_post_id is required' }, { status: 400 })
    }

    const supabase = createServerClient()

    // Get the scraped post
    const { data: scrapedPost, error: postError } = await supabase
      .from('scraped_posts')
      .select('*, watchlist_pages(page_name)')
      .eq('id', scraped_post_id)
      .single()

    if (postError || !scrapedPost) {
      return NextResponse.json({ error: 'Scraped post not found' }, { status: 404 })
    }

    if (!scrapedPost.original_text) {
      return NextResponse.json({ error: 'Scraped post has no text to rewrite' }, { status: 400 })
    }

    // Get persona — use provided ID or fall back to active persona
    let personaQuery = supabase.from('personas').select('*')
    if (persona_id) {
      personaQuery = personaQuery.eq('id', persona_id)
    } else {
      personaQuery = personaQuery.eq('is_active', true)
    }
    const { data: persona, error: personaError } = await personaQuery.single()

    if (personaError || !persona) {
      return NextResponse.json({ error: 'No persona found. Create or activate one first.' }, { status: 404 })
    }

    // Rewrite with IRIS
    const rewrittenCaption = await rewriteContent(
      scrapedPost.original_text,
      persona,
      {
        source_page: scrapedPost.watchlist_pages?.page_name,
        engagement_score: scrapedPost.engagement_score,
      }
    )

    // Save to generated_content
    const { data: content, error: saveError } = await supabase
      .from('generated_content')
      .insert({
        scraped_post_id: scrapedPost.id,
        persona_id: persona.id,
        rewritten_caption: rewrittenCaption,
        status: 'draft',
      })
      .select()
      .single()

    if (saveError) {
      return NextResponse.json(
        { error: 'Failed to save generated content', details: saveError.message },
        { status: 500 }
      )
    }

    // Mark scraped post as used
    await supabase
      .from('scraped_posts')
      .update({ status: 'used' })
      .eq('id', scraped_post_id)

    return NextResponse.json({
      success: true,
      generated_content_id: content.id,
      persona_used: persona.name,
      original_text: scrapedPost.original_text,
      rewritten_caption: rewrittenCaption,
    })
  } catch (error) {
    console.error('IRIS rewrite error:', error)
    return NextResponse.json(
      { error: 'Rewrite failed', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
