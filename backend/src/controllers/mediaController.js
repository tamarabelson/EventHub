const path = require('path');
const fs = require('fs');
const archiver = require('archiver');
const { pool } = require('../config/database');
const Media = require('../models/Media');

// Get all media for an event
const getEventMedia = async (req, res) => {
  try {
    const { eventId } = req.params;

    // Verify event ownership
    const eventCheck = await pool.query(
      'SELECT id, name FROM events WHERE id = $1 AND user_id = $2',
      [eventId, req.user.id]
    );

    if (eventCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const media = await Media.find({ eventId: parseInt(eventId) })
      .sort({ timestamp: -1 });

    res.json({ media });
  } catch (error) {
    console.error('Get media error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Get media stats for an event
const getMediaStats = async (req, res) => {
  try {
    const { eventId } = req.params;

    // Verify event ownership
    const eventCheck = await pool.query(
      'SELECT id FROM events WHERE id = $1 AND user_id = $2',
      [eventId, req.user.id]
    );

    if (eventCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const totalCount = await Media.countDocuments({ eventId: parseInt(eventId) });
    const imageCount = await Media.countDocuments({ eventId: parseInt(eventId), fileType: 'image' });
    const videoCount = await Media.countDocuments({ eventId: parseInt(eventId), fileType: 'video' });

    // Get unique contributors
    const uniquePhones = await Media.distinct('guestPhone', { eventId: parseInt(eventId) });

    res.json({
      stats: {
        total: totalCount,
        images: imageCount,
        videos: videoCount,
        contributors: uniquePhones.length
      }
    });
  } catch (error) {
    console.error('Get media stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Download all media as zip
const downloadAllMedia = async (req, res) => {
  try {
    const { eventId } = req.params;

    // Verify event ownership
    const eventCheck = await pool.query(
      'SELECT id, name FROM events WHERE id = $1 AND user_id = $2',
      [eventId, req.user.id]
    );

    if (eventCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const event = eventCheck.rows[0];
    const uploadsPath = process.env.UPLOADS_PATH || './uploads';
    const eventFolder = path.join(uploadsPath, eventId.toString());

    // Check if folder exists
    if (!fs.existsSync(eventFolder)) {
      return res.status(404).json({ error: 'No media found for this event' });
    }

    // Create sanitized filename
    const safeName = event.name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const zipFileName = `${safeName}_media.zip`;

    // Set headers
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${zipFileName}"`);

    // Create archive
    const archive = archiver('zip', {
      zlib: { level: 5 }
    });

    // Pipe archive to response
    archive.pipe(res);

    // Add files from the event folder
    archive.directory(eventFolder, false);

    // Finalize
    await archive.finalize();
  } catch (error) {
    console.error('Download media error:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
};

// Delete single media item
const deleteMedia = async (req, res) => {
  try {
    const { eventId, mediaId } = req.params;

    // Verify event ownership
    const eventCheck = await pool.query(
      'SELECT id FROM events WHERE id = $1 AND user_id = $2',
      [eventId, req.user.id]
    );

    if (eventCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    // Find and delete media
    const media = await Media.findOneAndDelete({
      _id: mediaId,
      eventId: parseInt(eventId)
    });

    if (!media) {
      return res.status(404).json({ error: 'Media not found' });
    }

    // Delete file from disk
    const uploadsPath = process.env.UPLOADS_PATH || './uploads';
    const filePath = path.join(uploadsPath, eventId.toString(), media.fileName);

    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    res.json({ message: 'Media deleted successfully' });
  } catch (error) {
    console.error('Delete media error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports = {
  getEventMedia,
  getMediaStats,
  downloadAllMedia,
  deleteMedia
};
