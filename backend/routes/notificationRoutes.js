const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const { verifyToken } = require('../middleware/authMiddleware');

router.get('/unread', verifyToken, notificationController.getUnreadNotifications);
router.post('/ack', verifyToken, notificationController.acknowledgeNotifications);

module.exports = router;
