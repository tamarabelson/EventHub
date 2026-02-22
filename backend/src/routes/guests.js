const express = require('express');
const router = express.Router();
const multer = require('multer');
const guestController = require('../controllers/guestController');
const authMiddleware = require('../middleware/auth');

// Configure multer for CSV upload (memory storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'), false);
    }
  }
});

// All routes require authentication
router.use(authMiddleware);

// Guest routes
router.get('/:eventId', guestController.getGuests);
router.post('/:eventId', guestController.addGuest);
router.post('/:eventId/csv', upload.single('file'), guestController.addGuestsFromCSV);
router.put('/:eventId/:guestId', guestController.updateGuest);
router.delete('/:eventId/:guestId', guestController.deleteGuest);

module.exports = router;
