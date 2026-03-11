import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { scrapeFacebookPage } from '@/lib/scout/scraper'

export const dynamic = 'force-dynamic'
export const maxDuration = 300 // 5 minutes for scraping multiple pages

/**
 * SCOUT Mode 1: Daily Watchlist Scraper
 * GET /api/scout/run
 *
 * Crawls all active daily watchlist pages.
 * If total posts scraped = 0, triggers book review fallback (Mode 3).
 * Called by Vercel cron every 24 hours, or manually for testing.
 */
export async function GET() {
  try {
    const supabase = createServerClient()

    // Get all active daily watchlist pages
    const { data: watchlistPages, error: fetchError } = await supabase
      .from('watchlist_pages')
      .select('*')
      .eq('source_type', 'daily')
      .eq('status', 'active')

    if (fetchError) {
      return NextResponse.json(
        { error: 'Failed to fetch watchlist', details: fetchError.message },
        { status: 500 }
      )
    }

    if (!watchlistPages || watchlistPages.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No active watchlist pages found',
        total_posts: 0,
        fallback_triggered: false,
      })
    }

    let totalPostsScraped = 0
    const results: Array<{
      page_name: string
      page_url: string
      posts_scraped: number
      error?: string
    }> = []

    // Scrape each watchlist page
    for (const page of watchlistPages) {
      try {
        const scrapedPosts = await scrapeFacebookPage(page.page_url)

        if (scrapedPosts.length > 0) {
          // Save scraped posts
          const postsToInsert = scrapedPosts.map((post) => ({
            watchlist_page_id: page.id,
            original_text: post.original_text,
            original_image_url: post.original_image_url,
            engagement_score: post.engagement_score,
            likes: post.likes,
            comments: post.comments,
            shares: post.shares,
            post_url: post.post_url,
            source_type: 'daily' as const,
            status: 'new' as const,
          }))

          await supabase.from('scraped_posts').insert(postsToInsert)
        }

        // Update last_scraped_at
        await supabase
          .from('watchlist_pages')
          .update({ last_scraped_at: new Date().toISOString() })
          .eq('id', page.id)

        totalPostsScraped += scrapedPosts.length
        results.push({
          page_name: page.page_name,
          page_url: page.page_url,
          posts_scraped: scrapedPosts.length,
        })
      } catch (error) {
        results.push({
          page_name: page.page_name,
          page_url: page.page_url,
          posts_scraped: 0,
          error: error instanceof Error ? error.message : 'Unknown error',
        })
      }
    }

    // Mode 3: Book review fallback — triggered when 0 posts scraped
    let fallbackTriggered = false
    if (totalPostsScraped === 0) {
      fallbackTriggered = true
      await triggerBookReviewFallback(supabase)
    }

    return NextResponse.json({
      success: true,
      total_posts: totalPostsScraped,
      pages_scraped: results.length,
      fallback_triggered: fallbackTriggered,
      results,
    })
  } catch (error) {
    console.error('SCOUT daily run error:', error)
    return NextResponse.json(
      { error: 'Daily scrape failed', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

/**
 * Mode 3: Book Review Fallback
 * When daily scrape returns 0 usable posts, pick a random book
 * and create a placeholder book_review entry for IRIS to generate later.
 */
async function triggerBookReviewFallback(supabase: ReturnType<typeof createServerClient>) {
  try {
    // Get all books
    const { data: books } = await supabase.from('books').select('id, title')

    if (!books || books.length === 0) return

    // Get books that already have reviews to avoid repeats
    const { data: existingReviews } = await supabase
      .from('book_reviews')
      .select('book_id')

    const reviewedBookIds = new Set(existingReviews?.map((r) => r.book_id) || [])
    const unreviewed = books.filter((b) => !reviewedBookIds.has(b.id))

    // Pick from unreviewed first, or any book if all reviewed
    const pool = unreviewed.length > 0 ? unreviewed : books
    const selectedBook = pool[Math.floor(Math.random() * pool.length)]

    // Get active persona
    const { data: persona } = await supabase
      .from('personas')
      .select('id')
      .eq('is_active', true)
      .single()

    // Create book review entry (IRIS will generate the actual post in Sprint 3)
    await supabase.from('book_reviews').insert({
      book_id: selectedBook.id,
      persona_id: persona?.id || null,
      generated_post: null, // IRIS fills this
    })

    console.log(`SCOUT fallback: Book review queued for "${selectedBook.title}"`)
  } catch (error) {
    console.error('Book review fallback error:', error)
  }
}
