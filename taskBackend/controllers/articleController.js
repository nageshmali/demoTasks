const Article = require('../models/Article');

// ============================================
// GET ALL ARTICLES
// ============================================
// This function handles: GET /api/articles
const getArticles = async (req, res) => {
  try {
    // Get query parameters from URL
    const { type, includeAll, page = 1, limit = 15 } = req.query;
    
    // Start building database query
    let query = {};
    
    // Filter by type if user specified (original or updated)
    if (type) {
      query.type = type;
    }
    
    // By default, only show original articles (not AI-updated versions)
    // Unless user specifically asks for all with includeAll=true
    if (!includeAll) {
      query.originalArticleId = null;
    }
    
    // Calculate how many articles to skip for pagination
    const skip = (page - 1) * limit;
    
    // Get articles from database
    const articles = await Article.find(query)
      .sort({ createdAt: -1 }) // Newest first
      .limit(parseInt(limit))  // Maximum articles per page
      .skip(skip)              // Skip articles for previous pages
      .populate('originalArticleId', 'title url'); // Get details of linked original article
    
    // Count total articles matching the query
    const total = await Article.countDocuments(query);
    
    // Send response
    res.json({
      success: true,
      count: articles.length,
      total: total,
      page: parseInt(page),
      pages: Math.ceil(total / limit),
      data: articles
    });
    
  } catch (error) {
    // If something goes wrong, send error
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// ============================================
// GET SINGLE ARTICLE BY ID
// ============================================
// This function handles: GET /api/articles/:id
const getArticle = async (req, res) => {
  try {
    // Get article ID from URL parameter
    const article = await Article.findById(req.params.id)
      .populate('originalArticleId', 'title url content');
    
    // If article not found
    if (!article) {
      return res.status(404).json({
        success: false,
        message: 'Article not found'
      });
    }
    
    // If this is an original article, get all its updated versions
    let updatedVersions = [];
    if (article.type === 'original') {
      updatedVersions = await Article.find({ originalArticleId: article._id });
    }
    
    // Send response with article and its updated versions
    res.json({
      success: true,
      data: {
        ...article.toObject(),
        updatedVersions: updatedVersions
      }
    });
    
  } catch (error) {
    // Handle invalid ID format
    if (error.kind === 'ObjectId') {
      return res.status(404).json({
        success: false,
        message: 'Article not found'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// ============================================
// CREATE NEW ARTICLE
// ============================================
// This function handles: POST /api/articles
const createArticle = async (req, res) => {
  try {
    // Extract data from request body
    const {
      title,
      content,
      url,
      author,
      publishedDate,
      imageUrl,
      type,
      originalArticleId,
      references
    } = req.body;
    
    // Validation: title and content are required
    if (!title || !content) {
      return res.status(400).json({
        success: false,
        message: 'Please provide title and content'
      });
    }
    
    // If creating an updated article, must provide original article ID
    if (type === 'updated' && !originalArticleId) {
      return res.status(400).json({
        success: false,
        message: 'originalArticleId is required for updated articles'
      });
    }
    
    // Create article in database
    const article = await Article.create({
      title,
      content,
      url,
      author,
      publishedDate,
      imageUrl,
      type,
      originalArticleId,
      references
    });
    
    // Send success response
    res.status(201).json({
      success: true,
      message: 'Article created successfully',
      data: article
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// ============================================
// UPDATE ARTICLE
// ============================================
// This function handles: PUT /api/articles/:id
const updateArticle = async (req, res) => {
  try {
    // Find article by ID
    let article = await Article.findById(req.params.id);
    
    // If not found
    if (!article) {
      return res.status(404).json({
        success: false,
        message: 'Article not found'
      });
    }
    
    // Update article with new data
    article = await Article.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,           // Return updated document
        runValidators: true  // Validate data before updating
      }
    );
    
    // Send success response
    res.json({
      success: true,
      message: 'Article updated successfully',
      data: article
    });
    
  } catch (error) {
    if (error.kind === 'ObjectId') {
      return res.status(404).json({
        success: false,
        message: 'Article not found'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// ============================================
// DELETE ARTICLE
// ============================================
// This function handles: DELETE /api/articles/:id
const deleteArticle = async (req, res) => {
  try {
    // Find article
    const article = await Article.findById(req.params.id);
    
    if (!article) {
      return res.status(404).json({
        success: false,
        message: 'Article not found'
      });
    }
    
    // If deleting original article, also delete all updated versions
    if (article.type === 'original') {
      await Article.deleteMany({ originalArticleId: article._id });
    }
    
    // Delete the article
    await article.deleteOne();
    
    res.json({
      success: true,
      message: 'Article deleted successfully',
      data: {}
    });
    
  } catch (error) {
    if (error.kind === 'ObjectId') {
      return res.status(404).json({
        success: false,
        message: 'Article not found'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// Export all functions so routes can use them
module.exports = {
  getArticles,
  getArticle,
  createArticle,
  updateArticle,
  deleteArticle
};