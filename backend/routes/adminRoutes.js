const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');

router.post('/login', adminController.login);
router.get('/users', verifyToken, isAdmin, adminController.getUsers);
router.put('/users/:id', verifyToken, isAdmin, adminController.updateUser);
router.delete('/users/:id', verifyToken, isAdmin, adminController.deleteUser);
router.get('/transactions', verifyToken, isAdmin, adminController.getTransactions);
router.get('/stats', verifyToken, isAdmin, adminController.getDashboardStats);

module.exports = router;
