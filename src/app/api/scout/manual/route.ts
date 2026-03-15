import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'

/**
 * SCOUT Mode 4: Manual Content Entry
 * POST /api/scout/manual
 * Body: {
 *   text: string,
 *   image_url?: string,
 *   source_name?: string,
 *   source_url?: string,
 *   likes?: number,
 *   comments?: number,
 *   shares?: number,
 * }
 *
 * Manually add content (copy-pasted from Facebook or extracted via Chrome).
 */
export async function POST(request: NextRequest) {
  try {
    const { text, image_url, source_name, source_url, likes = 0, comments = 0, shares = 0 } = await request.json()

    if (!text && !image_url) {
      return NextResponse.json({ error: 'Text or image URL is required' }, { status: 400 })
    }

    const supabase = createServerClient()

    // Find or create a watchlist entry for manual content
    let watchlistPageId: string

    const pageName = source_name || 'Manual Entry'
    const pageUrl = `manual://${pageName.toLowerCase().replace(/\s+/g, '-')}`

    const { data: existing } = await supabase
      .from('watchlist_pages')
      .select('id')
      .eq('source_type', 'manual')
      .eq('page_name', pageName)
      .limit(1)
      .single()

    if (existing) {
      watchlistPageId = existing.id
    } else {
      const { data: created, error: createError } = await supabase
        .from('watchlist_pages')
        .insert({
          page_name: pageName,
          page_url: pageUrl,
          source_type: 'manual',
          status: 'active',
        })
        .select()
        .single()

      if (createError || !created) {
        return NextResponse.json({ error: 'Failed to create manual entry source' }, { status: 500 })
      }
      watchlistPageId = created.id
    }

    const engagement_score = likes * 1 + comments * 3 + shares * 5

    const { data: post, error: insertError } = await supabase
      .from('scraped_posts')
      .insert({
        watchlist_page_id: watchlistPageId,
        original_text: text || null,
        original_image_url: image_url || null,
        post_url: source_url || null,
        likes,
        comments,
        shares,
        engagement_score,
        source_type: 'manual',
        status: 'new',
      })
      .select()
      .single()

    if (insertError) {
      return NextResponse.json({ error: 'Failed to save post', details: insertError.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      post_id: post.id,
      source_name: source_name || 'Manual Entry',
    })
  } catch (error) {
    console.error('Manual entry error:', error)
    return NextResponse.json(
      { error: 'Failed to save content', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
