import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { scrapeFacebookPage } from '@/lib/scout/scraper'

/**
 * SCOUT Mode 2: One-Time Scrape
 * POST /api/scout/scrape-once
 * Body: { url: string, page_name?: string }
 *
 * Scrapes any URL once immediately.
 * Tagged as source_type='one_time'.
 */
export async function POST(request: NextRequest) {
  try {
    const { url, page_name } = await request.json()

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 })
    }

    const supabase = createServerClient()

    // Create or find watchlist entry for one-time scrape
    const { data: watchlistPage, error: watchlistError } = await supabase
      .from('watchlist_pages')
      .insert({
        page_name: page_name || extractPageName(url),
        page_url: url,
        source_type: 'one_time',
        status: 'active',
        last_scraped_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (watchlistError) {
      return NextResponse.json(
        { error: 'Failed to create watchlist entry', details: watchlistError.message },
        { status: 500 }
      )
    }

    // Scrape the page
    const scrapedPosts = await scrapeFacebookPage(url)

    if (scrapedPosts.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Scrape completed but no posts found',
        watchlist_page_id: watchlistPage.id,
        posts_scraped: 0,
      })
    }

    // Save scraped posts
    const postsToInsert = scrapedPosts.map((post) => ({
      watchlist_page_id: watchlistPage.id,
      original_text: post.original_text,
      original_image_url: post.original_image_url,
      engagement_score: post.engagement_score,
      likes: post.likes,
      comments: post.comments,
      shares: post.shares,
      post_url: post.post_url,
      source_type: 'one_time' as const,
      status: 'new' as const,
    }))

    const { error: insertError } = await supabase
      .from('scraped_posts')
      .insert(postsToInsert)

    if (insertError) {
      return NextResponse.json(
        { error: 'Failed to save scraped posts', details: insertError.message },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      watchlist_page_id: watchlistPage.id,
      posts_scraped: scrapedPosts.length,
      posts: scrapedPosts,
    })
  } catch (error) {
    console.error('SCOUT scrape-once error:', error)
    return NextResponse.json(
      { error: 'Scrape failed', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

function extractPageName(url: string): string {
  try {
    const pathname = new URL(url).pathname
    const name = pathname.split('/').filter(Boolean).pop() || 'Unknown'
    return name.charAt(0).toUpperCase() + name.slice(1)
  } catch {
    return 'Unknown Page'
  }
}
