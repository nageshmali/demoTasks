// Import required packages
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

// Import our database connection
const connectDB = require('./config/db');

// Import our routes
const articleRoutes = require('./routes/articleRoutes');

// Load environment variables from .env file
dotenv.config();

// Connect to MongoDB database
connectDB();

// Create Express application
const app = express();

// ============================================
// MIDDLEWARE
// ============================================
// CORS: Allows React app to call our API
app.use(cors());

// Parse JSON data in request body
app.use(express.json());

// Parse URL-encoded data
app.use(express.urlencoded({ extended: true }));

// ============================================
// ROUTES
// ============================================
// Use article routes for /api/articles
app.use('/api/articles', articleRoutes);

// Root route - shows API is running
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'BeyondChats API is running',
    version: '1.0.0',
    endpoints: {
      articles: '/api/articles',
      singleArticle: '/api/articles/:id'
    }
  });
});

// ============================================
// ERROR HANDLER
// ============================================
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    message: 'Something went wrong!',
    error: err.message
  });
});

// ============================================
// START SERVER
// ============================================
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`========================================`);
  console.log(`Server running on port ${PORT}`);
  console.log(`API URL: http://localhost:${PORT}`);
  console.log(`========================================`);
});