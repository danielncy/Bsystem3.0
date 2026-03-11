export interface WatchlistPage {
  id: string
  page_name: string
  page_url: string
  source_type: 'daily' | 'one_time'
  status: 'active' | 'paused' | 'error'
  last_scraped_at: string | null
  created_at: string
}

export interface ScrapedPost {
  id: string
  watchlist_page_id: string | null
  original_text: string | null
  original_image_url: string | null
  engagement_score: number
  likes: number
  comments: number
  shares: number
  post_url: string | null
  source_type: 'daily' | 'one_time'
  status: 'new' | 'reviewed' | 'used' | 'skipped'
  scraped_at: string
}

export interface Persona {
  id: string
  name: string
  description: string | null
  voice_fingerprint: {
    language_ratio?: string
    structure?: string
    tone?: string
    emotion?: string
    topics?: string[]
    audience?: string
  }
  sample_posts: string[]
  is_active: boolean
  created_at: string
}

export interface GeneratedContent {
  id: string
  scraped_post_id: string | null
  persona_id: string | null
  rewritten_caption: string | null
  image_prompt: string | null
  generated_image_url: string | null
  style_template: string | null
  status: 'draft' | 'ready' | 'exported'
  created_at: string
}

export interface Book {
  id: string
  title: string
  author: string
  summary: string | null
  key_lessons: string[]
  created_at: string
}

export interface BookReview {
  id: string
  book_id: string
  generated_post: string | null
  persona_id: string | null
  created_at: string
}

export interface ImageTemplate {
  id: string
  name: string
  description: string | null
  base_prompt: string
  parameters: Record<string, unknown>
  created_at: string
}
