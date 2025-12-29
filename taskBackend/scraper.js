// ============================================
// IMPORT REQUIRED PACKAGES
// ============================================
const axios = require('axios');
const cheerio = require('cheerio');
const puppeteer = require('puppeteer');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

// Import Article model
const Article = require('./models/Article');

// Load environment variables from .env file
dotenv.config();

// ============================================
// CONNECT TO MONGODB DATABASE
// ============================================
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('MongoDB Connected for scraping'))
  .catch(err => {
    console.error('MongoDB connection error:', err);
    process.exit(1); // Exit if database connection fails
  });

// ============================================
// SCRAPE USING PUPPETEER (AUTOMATED BROWSER)
// ============================================
// Why Puppeteer? Some websites load content dynamically with JavaScript
// Puppeteer launches a real browser to render the page fully
async function scrapeWithPuppeteer(url) {
  // Launch headless browser
  const browser = await puppeteer.launch({
    headless: 'new', // Run without opening browser window
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    // Create new page (tab)
    const page = await browser.newPage();
    
    // Set user agent (pretend to be a real browser)
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
    
    console.log(`Loading page: ${url}`);
    
    // Navigate to the URL
    await page.goto(url, { 
      waitUntil: 'networkidle2', // Wait until network is idle (page fully loaded)
      timeout: 30000  // 30 second timeout
    });

    // Wait 2 more seconds for any delayed content to load
    // Wait 2 more seconds for any delayed content to load
    await new Promise(resolve => setTimeout(resolve, 2000));


    // Get the full HTML content of the page
    const content = await page.content();
    
    // Parse HTML with Cheerio (jQuery-like syntax)
    return cheerio.load(content);
    
  } catch (error) {
    console.error(`Error loading page: ${error.message}`);
    throw error;
  } finally {
    // Always close the browser to free up resources
    await browser.close();
  }
}

// ============================================
// FIND LAST PAGE NUMBER
// ============================================
// Websites often have multiple pages of articles (pagination)
// We need to find the LAST page to get the oldest articles
async function findLastPage(baseUrl) {
  try {
    // Load the main blog page
    const $ = await scrapeWithPuppeteer(baseUrl);
    
    let lastPage = 1; // Default to page 1
    
    // Look through all links (<a> tags) on the page
    $('a').each(function() {
      const href = $(this).attr('href');
      if (href) {
        // Check if link matches pagination pattern: /blogs/page/2, /blogs/page/3, etc.
        const match = href.match(/\/blogs\/page\/(\d+)/);
        if (match) {
          const pageNum = parseInt(match[1]);
          // Keep track of the highest page number found
          if (pageNum > lastPage) {
            lastPage = pageNum;
          }
        }
      }
    });

    console.log(`Last page found: ${lastPage}`);
    return lastPage;
    
  } catch (error) {
    console.error('Error finding last page:', error.message);
    return 1; // Default to page 1 if error occurs
  }
}

// ============================================
// SCRAPE ARTICLE LINKS FROM A PAGE
// ============================================
// Get URLs of individual articles from a blog listing page
async function scrapeArticleLinks(pageUrl) {
  try {
    // Load the page
    const $ = await scrapeWithPuppeteer(pageUrl);
    
    const articleLinks = [];
    
    // Try multiple CSS selectors (different websites structure HTML differently)
    const selectors = [
      'article a',        // Links inside <article> tags
      '.post a',          // Links inside elements with class "post"
      '.blog-post a',     // Links inside elements with class "blog-post"
      '.entry a',         // Links inside elements with class "entry"
      'h2 a',             // Links inside <h2> headings
      'h3 a',             // Links inside <h3> headings
      '.post-title a',    // Links inside elements with class "post-title"
      '.entry-title a'    // Links inside elements with class "entry-title"
    ];

    // Try each selector
    for (const selector of selectors) {
      $(selector).each(function() {
        let href = $(this).attr('href');
        
        // Only get blog article links (not navigation, footer links, etc.)
        if (href && href.includes('blog') && !href.includes('#')) {
          // Make sure URL is absolute (starts with http://)
          if (!href.startsWith('http')) {
            href = 'https://beyondchats.com' + (href.startsWith('/') ? href : '/' + href);
          }
          
          // Avoid adding duplicate links
          if (!articleLinks.includes(href)) {
            articleLinks.push(href);
          }
        }
      });
      
      // Stop if we found at least 5 links
      if (articleLinks.length >= 5) break;
    }

    console.log(`Found ${articleLinks.length} article links`);
    return articleLinks.slice(0, 5); // Return only the first 5 links
    
  } catch (error) {
    console.error('Error scraping article links:', error.message);
    return [];
  }
}

// ============================================
// SCRAPE FULL ARTICLE CONTENT
// ============================================
// Visit each individual article page and extract all the data
async function scrapeArticleContent(url) {
  try {
    console.log(`Scraping article: ${url}`);
    
    // Load the article page
    const $ = await scrapeWithPuppeteer(url);
    
    // Remove unwanted elements that might interfere with content extraction
    $('script, style, nav, header, footer, aside, .comments, .sidebar').remove();
    
    // ========== EXTRACT TITLE ==========
    let title = '';
    const titleSelectors = [
      'h1',              // Main heading
      '.entry-title',    // Common WordPress class
      '.post-title',     // Another common class
      'h1.title',        // h1 with class "title"
      'article h1'       // h1 inside article tag
    ];
    
    // Try each selector until we find a title
    for (const selector of titleSelectors) {
      const element = $(selector).first();
      if (element.length) {
        title = element.text().trim();
        if (title) break; // Stop once we find a title
      }
    }

    // ========== EXTRACT MAIN CONTENT ==========
    let content = '';
    const contentSelectors = [
      'article',           // <article> tag
      '.entry-content',    // Common WordPress class
      '.post-content',     // Another common class
      '.article-content',  // Generic article content class
      '.content',          // Generic content class
      'main article',      // article inside main tag
      '.post-body'         // Post body class
    ];
    
    // Try each selector until we find substantial content
    for (const selector of contentSelectors) {
      const element = $(selector).first();
      if (element.length) {
        content = element.text().trim();
        if (content.length > 200) break; // Need at least 200 characters
      }
    }

    // ========== EXTRACT AUTHOR ==========
    let author = 'Unknown'; // Default value
    const authorSelectors = [
      '.author',
      '.by-author',
      '.post-author',
      '.author-name'
    ];
    
    // Try to find author name
    for (const selector of authorSelectors) {
      const element = $(selector).first();
      if (element.length) {
        author = element.text().trim();
        if (author) break;
      }
    }

    // ========== EXTRACT FEATURED IMAGE ==========
    let imageUrl = null;
    const imgSelectors = [
      'article img',           // Images inside article
      '.post-thumbnail img',   // Featured image thumbnail
      '.featured-image img',   // Featured image
      'img'                    // Any image as fallback
    ];
    
    // Try to find the main image
    for (const selector of imgSelectors) {
      const element = $(selector).first();
      if (element.length) {
        imageUrl = element.attr('src');
        
        // Make URL absolute if it's relative
        if (imageUrl && !imageUrl.startsWith('http')) {
          imageUrl = 'https://beyondchats.com' + imageUrl;
        }
        
        if (imageUrl) break;
      }
    }

    // ========== CLEAN UP CONTENT ==========
    // Remove extra whitespace, newlines, etc.
    content = content.replace(/\s+/g, ' ').trim();

    // ========== VALIDATION ==========
    // Make sure we have minimum required data
    if (!title || !content || content.length < 100) {
      console.log('Insufficient content found');
      return null;
    }

    // Return the extracted article data
    return {
      title,
      content,
      url,
      author,
      imageUrl,
      type: 'original' // Mark as original (not AI-enhanced)
    };
    
  } catch (error) {
    console.error(`Error scraping article content from ${url}:`, error.message);
    return null;
  }
}

// ============================================
// MAIN SCRAPING FUNCTION
// ============================================
// Orchestrates the entire scraping process
async function scrapeArticles() {
  console.log('='.repeat(60));
  console.log('Starting BeyondChats Article Scraper');
  console.log('='.repeat(60));

  try {
    const baseUrl = 'https://beyondchats.com/blogs/';
    
    // ========== STEP 1: FIND THE LAST PAGE ==========
    console.log('\n📋 Step 1: Finding last page...');
    const lastPage = await findLastPage(baseUrl);
    
    // Construct URL for the last page
    const lastPageUrl = lastPage > 1 
      ? `${baseUrl}page/${lastPage}/` 
      : baseUrl;
    
    // ========== STEP 2: GET ARTICLE LINKS FROM LAST PAGE ==========
    console.log(`\n🔗 Step 2: Scraping article links from ${lastPageUrl}`);
    const articleLinks = await scrapeArticleLinks(lastPageUrl);
    
    // Check if we found any articles
    if (articleLinks.length === 0) {
      console.log('❌ No articles found. Exiting.');
      process.exit(0);
    }

    // ========== STEP 3: SCRAPE EACH ARTICLE ==========
    console.log(`\n📰 Step 3: Scraping ${articleLinks.length} articles...`);
    const articles = [];
    
    // Loop through each article link
    for (let i = 0; i < articleLinks.length; i++) {
      console.log(`\n[${i + 1}/${articleLinks.length}]`);
      
      // Scrape the article content
      const articleData = await scrapeArticleContent(articleLinks[i]);
      
      if (articleData) {
        articles.push(articleData);
        console.log(`✅ Successfully scraped: ${articleData.title.substring(0, 50)}...`);
      } else {
        console.log(`❌ Failed to scrape article`);
      }
      
      // Wait 1 second between requests (be polite to the website server)
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    // ========== STEP 4: SAVE TO DATABASE ==========
    console.log(`\n💾 Step 4: Saving ${articles.length} articles to database...`);
    
    // Save each article to MongoDB
    for (const articleData of articles) {
      try {
        // Check if article already exists (avoid duplicates)
        const existing = await Article.findOne({ url: articleData.url });
        
        if (existing) {
          console.log(`⚠️  Article already exists: ${articleData.title.substring(0, 50)}...`);
        } else {
          // Create new article in database
          await Article.create(articleData);
          console.log(`✅ Saved: ${articleData.title.substring(0, 50)}...`);
        }
      } catch (error) {
        console.error(`❌ Error saving article: ${error.message}`);
      }
    }

    // ========== COMPLETION MESSAGE ==========
    console.log('\n' + '='.repeat(60));
    console.log(`✅ Scraping completed! ${articles.length} articles processed.`);
    console.log('='.repeat(60));
    
  } catch (error) {
    console.error('❌ Fatal error:', error);
  } finally {
    // Close database connection and exit
    mongoose.connection.close();
    process.exit(0);
  }
}

// ============================================
// RUN THE SCRAPER
// ============================================
scrapeArticles();
