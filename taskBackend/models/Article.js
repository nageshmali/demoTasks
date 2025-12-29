// Import mongoose
const mongoose = require('mongoose');

// Define the structure of an article
const articleSchema = new mongoose.Schema(
  {
    // Title of the article (required, remove extra spaces)
    title: {
      type: String,
      required: true,
      trim: true
    },
    
    // Main content of the article (required)
    content: {
      type: String,
      required: true
    },
    
    // URL where article was found
    url: {
      type: String,
      trim: true
    },
    
    // Who wrote the article
    author: {
      type: String,
      trim: true,
      default: 'Unknown'
    },
    
    // When was it published
    publishedDate: {
      type: Date
    },
    
    // Featured image URL
    imageUrl: {
      type: String
    },
    
    // Type: original (scraped) or updated (AI-enhanced)
    type: {
      type: String,
      enum: ['original', 'updated'],
      default: 'original'
    },
    
    // If this is an updated article, link to original
    originalArticleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Article',
      default: null
    },
    
    // Array of reference URLs (for AI-enhanced articles)
    references: [{
      type: String
    }],
    
    // Was this article scraped from web?
    scraped: {
      type: Boolean,
      default: true
    }
  },
  {
    // Automatically add createdAt and updatedAt timestamps
    timestamps: true
  }
);

// Create indexes for faster database queries
articleSchema.index({ type: 1, createdAt: -1 });
articleSchema.index({ originalArticleId: 1 });

// Create the Article model
const Article = mongoose.model('Article', articleSchema);

// Export so other files can use it
module.exports = Article;