const express = require('express');
const path = require('path');
const cors = require('cors');
const morgan = require('morgan');
require('dotenv').config();

const initDb = require('./database/dbInit');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const accountRoutes = require('./routes/accountRoutes');
const transferRoutes = require('./routes/transferRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Standard Middleware
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend assets
app.use(express.static(path.join(__dirname, '../frontend')));

// API Route Registration
app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/account', accountRoutes);
app.use('/api/transfer', transferRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);

// Fallback error handler
app.use((err, req, res, next) => {
  console.error('Server error stack:', err.stack);
  res.status(500).json({ success: false, message: 'An internal server error occurred.' });
});

// Initialize database and boot the Express server
const startServer = async () => {
  try {
    // Run schema creation and admin seeding
    await initDb();
    
    app.listen(PORT, () => {
      console.log(`===================================================`);
      console.log(`   bankify Server running on port ${PORT}`);
      console.log(`   Local URL: http://localhost:${PORT}`);
      console.log(`===================================================`);
    });
  } catch (error) {
    console.error('Failed to start server due to database init failure:', error);
    // Note: We don't hard exit so the user doesn't crash their container, 
    // but the error is logged to help them supply the environment variables.
  }
};

startServer();
