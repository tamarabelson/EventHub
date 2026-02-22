const express = require('express');
const router = express.Router();
const mediaController = require('../controllers/mediaController');
const authMiddleware = require('../middleware/auth');

// All routes require authentication
router.use(authMiddleware);

// Media routes
router.get('/:eventId', mediaController.getEventMedia);
router.get('/:eventId/stats', mediaController.getMediaStats);
router.get('/:eventId/download', mediaController.downloadAllMedia);
router.delete('/:eventId/:mediaId', mediaController.deleteMedia);

module.exports = router;
