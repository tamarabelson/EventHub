const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const whatsappService = require('../services/whatsapp');
const schedulerService = require('../services/scheduler');
const authMiddleware = require('../middleware/auth');

// Get WhatsApp status (public for navbar indicator)
router.get('/status', (req, res) => {
  const status = whatsappService.getStatus();
  res.json(status);
});

// All other routes require authentication
router.use(authMiddleware);

// Send invitations to all guests for an event
router.post('/send-invites/:eventId', async (req, res) => {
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

    if (!whatsappService.isReady) {
      return res.status(503).json({
        error: 'WhatsApp is not connected. Please scan the QR code first.'
      });
    }

    const results = await whatsappService.sendBulkInvitations(parseInt(eventId));

    res.json({
      message: 'Invitations sent',
      sent: results.sent.length,
      failed: results.failed.length,
      details: results
    });
  } catch (error) {
    console.error('Send invites error:', error);
    res.status(500).json({ error: error.message || 'Failed to send invitations' });
  }
});

// Send reminder to all guests for an event
router.post('/send-reminder/:eventId', async (req, res) => {
  try {
    const { eventId } = req.params;
    const { type = 'after' } = req.body; // 'before' or 'after'

    // Verify event ownership
    const eventCheck = await pool.query(
      'SELECT id FROM events WHERE id = $1 AND user_id = $2',
      [eventId, req.user.id]
    );

    if (eventCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    if (!whatsappService.isReady) {
      return res.status(503).json({
        error: 'WhatsApp is not connected. Please scan the QR code first.'
      });
    }

    const results = await whatsappService.sendBulkReminders(parseInt(eventId), type);

    res.json({
      message: 'Reminders sent',
      sent: results.sent.length,
      failed: results.failed.length,
      details: results
    });
  } catch (error) {
    console.error('Send reminder error:', error);
    res.status(500).json({ error: error.message || 'Failed to send reminders' });
  }
});

// Send invitation to a specific guest
router.post('/send-invite/:eventId/:guestId', async (req, res) => {
  try {
    const { eventId, guestId } = req.params;

    // Verify event ownership and get event details
    const eventResult = await pool.query(
      'SELECT * FROM events WHERE id = $1 AND user_id = $2',
      [eventId, req.user.id]
    );

    if (eventResult.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const event = eventResult.rows[0];

    // Get guest
    const guestResult = await pool.query(
      'SELECT * FROM guests WHERE id = $1 AND event_id = $2',
      [guestId, eventId]
    );

    if (guestResult.rows.length === 0) {
      return res.status(404).json({ error: 'Guest not found' });
    }

    const guest = guestResult.rows[0];

    if (!whatsappService.isReady) {
      return res.status(503).json({
        error: 'WhatsApp is not connected. Please scan the QR code first.'
      });
    }

    await whatsappService.sendInvitation(
      guest.phone,
      guest.name,
      event.name,
      event.date,
      event.welcome_message
    );

    // Mark as sent
    await pool.query(
      'UPDATE guests SET invite_sent = true, invite_sent_at = NOW() WHERE id = $1',
      [guestId]
    );

    res.json({ message: 'Invitation sent successfully' });
  } catch (error) {
    console.error('Send invite error:', error);
    res.status(500).json({ error: error.message || 'Failed to send invitation' });
  }
});

module.exports = router;
