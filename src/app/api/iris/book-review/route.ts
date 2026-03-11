import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { generateBookReview } from '@/lib/iris/engine'

export const maxDuration = 60

/**
 * IRIS — Book Review Generator
 * POST /api/iris/book-review
 * Body: {
 *   book_id: string,
 *   persona_id?: string  (uses active persona if not provided)
 * }
 *
 * Generates an insight post from a book in the library.
 * Uses the persona's voice fingerprint.
 * Saves to book_reviews table.
 */
export async function POST(request: NextRequest) {
  try {
    const { book_id, persona_id } = await request.json()

    if (!book_id) {
      return NextResponse.json({ error: 'book_id is required' }, { status: 400 })
    }

    const supabase = createServerClient()

    // Get the book
    const { data: book, error: bookError } = await supabase
      .from('books')
      .select('*')
      .eq('id', book_id)
      .single()

    if (bookError || !book) {
      return NextResponse.json({ error: 'Book not found' }, { status: 404 })
    }

    // Get persona
    let personaQuery = supabase.from('personas').select('*')
    if (persona_id) {
      personaQuery = personaQuery.eq('id', persona_id)
    } else {
      personaQuery = personaQuery.eq('is_active', true)
    }
    const { data: persona, error: personaError } = await personaQuery.single()

    if (personaError || !persona) {
      return NextResponse.json(
        { error: 'No persona found. Create or activate one first.' },
        { status: 404 }
      )
    }

    // Generate book review post with IRIS
    const generatedPost = await generateBookReview(
      {
        title: book.title,
        author: book.author,
        summary: book.summary,
        key_lessons: book.key_lessons || [],
      },
      persona
    )

    // Save to book_reviews
    const { data: review, error: saveError } = await supabase
      .from('book_reviews')
      .insert({
        book_id: book.id,
        persona_id: persona.id,
        generated_post: generatedPost,
      })
      .select()
      .single()

    if (saveError) {
      return NextResponse.json(
        { error: 'Failed to save book review', details: saveError.message },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      review_id: review.id,
      book_title: book.title,
      persona_used: persona.name,
      generated_post: generatedPost,
    })
  } catch (error) {
    console.error('IRIS book-review error:', error)
    return NextResponse.json(
      { error: 'Book review generation failed', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
