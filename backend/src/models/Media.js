const mongoose = require('mongoose');

const mediaSchema = new mongoose.Schema({
  eventId: {
    type: Number,
    required: true,
    index: true
  },
  eventName: {
    type: String,
    required: true
  },
  guestPhone: {
    type: String,
    required: true,
    index: true
  },
  guestName: {
    type: String,
    default: 'Unknown'
  },
  filePath: {
    type: String,
    required: true
  },
  fileName: {
    type: String,
    required: true
  },
  fileType: {
    type: String,
    enum: ['image', 'video'],
    required: true
  },
  fileSize: {
    type: Number,
    default: 0
  },
  mimeType: {
    type: String
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Compound index for efficient queries
mediaSchema.index({ eventId: 1, timestamp: -1 });
mediaSchema.index({ eventId: 1, guestPhone: 1 });

module.exports = mongoose.model('Media', mediaSchema);
