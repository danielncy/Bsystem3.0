import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'

/**
 * SCOUT Mode 3: Manual Book Review Fallback
 * POST /api/scout/fallback
 * Body: { book_id?: string } — optional, picks random if not provided
 *
 * Manually triggers a book review fallback.
 * Creates a book_review entry for IRIS to generate.
 */
export async function POST(request: Request) {
  try {
    const supabase = createServerClient()
    const body = await request.json().catch(() => ({}))
    const { book_id } = body as { book_id?: string }

    let selectedBookId: string

    if (book_id) {
      // Verify book exists
      const { data: book, error } = await supabase
        .from('books')
        .select('id, title')
        .eq('id', book_id)
        .single()

      if (error || !book) {
        return NextResponse.json({ error: 'Book not found' }, { status: 404 })
      }
      selectedBookId = book.id
    } else {
      // Pick a random book, preferring unreviewed
      const { data: books } = await supabase.from('books').select('id, title')
      if (!books || books.length === 0) {
        return NextResponse.json({ error: 'No books in library' }, { status: 404 })
      }

      const { data: existingReviews } = await supabase
        .from('book_reviews')
        .select('book_id')

      const reviewedIds = new Set(existingReviews?.map((r) => r.book_id) || [])
      const unreviewed = books.filter((b) => !reviewedIds.has(b.id))
      const pool = unreviewed.length > 0 ? unreviewed : books
      const selected = pool[Math.floor(Math.random() * pool.length)]
      selectedBookId = selected.id
    }

    // Get active persona
    const { data: persona } = await supabase
      .from('personas')
      .select('id')
      .eq('is_active', true)
      .single()

    // Create book review entry
    const { data: review, error: insertError } = await supabase
      .from('book_reviews')
      .insert({
        book_id: selectedBookId,
        persona_id: persona?.id || null,
        generated_post: null,
      })
      .select('*, books(title, author)')
      .single()

    if (insertError) {
      return NextResponse.json(
        { error: 'Failed to create book review', details: insertError.message },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Book review fallback triggered',
      review,
    })
  } catch (error) {
    console.error('Manual fallback error:', error)
    return NextResponse.json(
      { error: 'Fallback failed', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
