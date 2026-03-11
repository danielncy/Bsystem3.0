import { chromium, type Browser, type Page } from 'playwright'

export interface ScrapedPostData {
  original_text: string | null
  original_image_url: string | null
  post_url: string | null
  likes: number
  comments: number
  shares: number
  engagement_score: number
}

/**
 * SCOUT — Facebook Page Scraper
 *
 * Scrapes public Facebook page posts using Playwright.
 * Extracts: post text, images, engagement metrics.
 * Engagement score = likes×1 + comments×3 + shares×5
 */
export async function scrapeFacebookPage(
  pageUrl: string,
  maxPosts: number = 10
): Promise<ScrapedPostData[]> {
  let browser: Browser | null = null

  try {
    browser = await chromium.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
      ],
    })

    const context = await browser.newContext({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      viewport: { width: 390, height: 844 },
      locale: 'en-US',
    })

    const page = await context.newPage()

    // Convert web.facebook.com to m.facebook.com for mobile scraping
    const mobileUrl = pageUrl
      .replace('web.facebook.com', 'm.facebook.com')
      .replace('www.facebook.com', 'm.facebook.com')

    await page.goto(mobileUrl, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    })

    // Wait for content to load
    await page.waitForTimeout(3000)

    // Dismiss any login modals or cookie banners
    await dismissPopups(page)

    // Scroll to load more posts
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => window.scrollBy(0, window.innerHeight))
      await page.waitForTimeout(2000)
    }

    // Extract posts
    const posts = await extractPosts(page, maxPosts)

    await browser.close()
    return posts
  } catch (error) {
    if (browser) await browser.close()
    console.error('SCOUT scraper error:', error)
    return []
  }
}

async function dismissPopups(page: Page): Promise<void> {
  try {
    // Try to close login modal
    const closeButtons = await page.$$('[aria-label="Close"], [data-testid="cookie-policy-manage-dialog-accept-button"]')
    for (const btn of closeButtons) {
      await btn.click().catch(() => {})
    }
    await page.waitForTimeout(500)

    // Try to dismiss "Not Now" on login prompt
    const notNowButtons = await page.$$('text="Not Now"')
    for (const btn of notNowButtons) {
      await btn.click().catch(() => {})
    }
  } catch {
    // Popups are optional — continue if none found
  }
}

async function extractPosts(page: Page, maxPosts: number): Promise<ScrapedPostData[]> {
  const posts: ScrapedPostData[] = []

  // Try multiple selector strategies for Facebook's structure
  const postData = await page.evaluate((limit: number) => {
    const results: Array<{
      text: string | null
      imageUrl: string | null
      postUrl: string | null
      reactions: string | null
      commentsText: string | null
      sharesText: string | null
    }> = []

    // Strategy 1: Look for article elements or post containers
    const postContainers = document.querySelectorAll(
      'article, [data-ft], [role="article"], .story_body_container'
    )

    const containers = postContainers.length > 0
      ? postContainers
      : document.querySelectorAll('div[data-testid="post_message"], .userContent, ._5pbx')

    containers.forEach((container, index) => {
      if (index >= limit) return

      // Extract text
      const textEl = container.querySelector(
        'p, [data-testid="post_message"], .userContent, ._5pbx, [data-ad-preview="message"]'
      )
      const text = textEl?.textContent?.trim() || null

      // Extract image
      const imgEl = container.querySelector('img[src*="scontent"], img[src*="fbcdn"]')
      const imageUrl = imgEl?.getAttribute('src') || null

      // Extract post URL
      const linkEl = container.querySelector('a[href*="/posts/"], a[href*="/photos/"], a[href*="story_fbid"]')
      const postUrl = linkEl?.getAttribute('href') || null

      // Extract engagement (these are approximate from visible text)
      const allText = container.textContent || ''
      const reactions = allText.match(/(\d+[\d,]*)\s*(likes?|reactions?)/i)?.[1] || null
      const commentsText = allText.match(/(\d+[\d,]*)\s*comments?/i)?.[1] || null
      const sharesText = allText.match(/(\d+[\d,]*)\s*shares?/i)?.[1] || null

      if (text || imageUrl) {
        results.push({ text, imageUrl, postUrl, reactions, commentsText, sharesText })
      }
    })

    // Fallback: if no structured containers found, try to grab any visible post-like content
    if (results.length === 0) {
      const paragraphs = document.querySelectorAll('div[style*="text-align"] p, div > span > span')
      paragraphs.forEach((p, index) => {
        if (index >= limit) return
        const text = p.textContent?.trim()
        if (text && text.length > 50) {
          results.push({
            text,
            imageUrl: null,
            postUrl: null,
            reactions: null,
            commentsText: null,
            sharesText: null,
          })
        }
      })
    }

    return results
  }, maxPosts)

  for (const data of postData) {
    const likes = parseEngagementNumber(data.reactions)
    const comments = parseEngagementNumber(data.commentsText)
    const shares = parseEngagementNumber(data.sharesText)

    posts.push({
      original_text: data.text,
      original_image_url: data.imageUrl,
      post_url: data.postUrl ? normalizePostUrl(data.postUrl) : null,
      likes,
      comments,
      shares,
      engagement_score: likes * 1 + comments * 3 + shares * 5,
    })
  }

  return posts
}

function parseEngagementNumber(text: string | null): number {
  if (!text) return 0
  const cleaned = text.replace(/,/g, '')
  const num = parseInt(cleaned, 10)
  return isNaN(num) ? 0 : num
}

function normalizePostUrl(url: string): string {
  if (url.startsWith('http')) return url
  return `https://www.facebook.com${url}`
}
