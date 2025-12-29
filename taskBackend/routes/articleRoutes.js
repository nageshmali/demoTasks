// Import express
const express = require('express');

// Create a router
const router = express.Router();

// Import controller functions
const {
  getArticles,
  getArticle,
  createArticle,
  updateArticle,
  deleteArticle
} = require('../controllers/articleController');

// Define routes
// Route: /api/articles
router.route('/')
  .get(getArticles)     // GET request → getArticles function
  .post(createArticle);  // POST request → createArticle function

// Route: /api/articles/:id
router.route('/:id')
  .get(getArticle)      // GET request → getArticle function
  .put(updateArticle)    // PUT request → updateArticle function
  .delete(deleteArticle); // DELETE request → deleteArticle function

// Export router
module.exports = router;