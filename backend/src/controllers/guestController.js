const { pool } = require('../config/database');
const { parse } = require('csv-parse/sync');
const Media = require('../models/Media');

// Helper to normalize phone number
const normalizePhone = (phone) => {
  // Remove all non-numeric characters except +
  let cleaned = phone.replace(/[^\d+]/g, '');
  // Remove leading + if present
  if (cleaned.startsWith('+')) {
    cleaned = cleaned.substring(1);
  }
  return cleaned;
};

// Get all guests for an event
const getGuests = async (req, res) => {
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

    const result = await pool.query(
      'SELECT * FROM guests WHERE event_id = $1 ORDER BY created_at DESC',
      [eventId]
    );

    // Get media counts per guest from MongoDB
    const guestsWithMedia = await Promise.all(
      result.rows.map(async (guest) => {
        const mediaCount = await Media.countDocuments({
          eventId: parseInt(eventId),
          guestPhone: normalizePhone(guest.phone)
        });
        return { ...guest, media_count: mediaCount };
      })
    );

    res.json({ guests: guestsWithMedia });
  } catch (error) {
    console.error('Get guests error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Add single guest
const addGuest = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { name, phone } = req.body;

    if (!name || !phone) {
      return res.status(400).json({ error: 'Name and phone are required' });
    }

    // Verify event ownership
    const eventCheck = await pool.query(
      'SELECT id FROM events WHERE id = $1 AND user_id = $2',
      [eventId, req.user.id]
    );

    if (eventCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const normalizedPhone = normalizePhone(phone);

    const result = await pool.query(
      `INSERT INTO guests (event_id, name, phone)
       VALUES ($1, $2, $3)
       ON CONFLICT (event_id, phone) DO UPDATE SET name = $2
       RETURNING *`,
      [eventId, name, normalizedPhone]
    );

    res.status(201).json({
      message: 'Guest added successfully',
      guest: result.rows[0]
    });
  } catch (error) {
    console.error('Add guest error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Add guests from CSV
const addGuestsFromCSV = async (req, res) => {
  try {
    const { eventId } = req.params;

    if (!req.file) {
      return res.status(400).json({ error: 'CSV file is required' });
    }

    // Verify event ownership
    const eventCheck = await pool.query(
      'SELECT id FROM events WHERE id = $1 AND user_id = $2',
      [eventId, req.user.id]
    );

    if (eventCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    // Parse CSV
    const csvContent = req.file.buffer.toString('utf-8');
    const records = parse(csvContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true
    });

    const added = [];
    const errors = [];

    for (const record of records) {
      // Support various column names
      const name = record.name || record.Name || record.NAME || record.guest_name || record.GuestName;
      const phone = record.phone || record.Phone || record.PHONE || record.phone_number || record.PhoneNumber || record.mobile || record.Mobile;

      if (!name || !phone) {
        errors.push({ record, error: 'Missing name or phone' });
        continue;
      }

      try {
        const normalizedPhone = normalizePhone(phone);
        const result = await pool.query(
          `INSERT INTO guests (event_id, name, phone)
           VALUES ($1, $2, $3)
           ON CONFLICT (event_id, phone) DO UPDATE SET name = $2
           RETURNING *`,
          [eventId, name, normalizedPhone]
        );
        added.push(result.rows[0]);
      } catch (err) {
        errors.push({ record, error: err.message });
      }
    }

    res.status(201).json({
      message: `Added ${added.length} guests`,
      added: added.length,
      errors: errors.length,
      errorDetails: errors
    });
  } catch (error) {
    console.error('CSV upload error:', error);
    res.status(500).json({ error: 'Error processing CSV file' });
  }
};

// Update guest
const updateGuest = async (req, res) => {
  try {
    const { eventId, guestId } = req.params;
    const { name, phone } = req.body;

    // Verify event ownership
    const eventCheck = await pool.query(
      'SELECT id FROM events WHERE id = $1 AND user_id = $2',
      [eventId, req.user.id]
    );

    if (eventCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const normalizedPhone = phone ? normalizePhone(phone) : undefined;

    const result = await pool.query(
      `UPDATE guests
       SET name = COALESCE($1, name),
           phone = COALESCE($2, phone)
       WHERE id = $3 AND event_id = $4
       RETURNING *`,
      [name, normalizedPhone, guestId, eventId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Guest not found' });
    }

    res.json({
      message: 'Guest updated successfully',
      guest: result.rows[0]
    });
  } catch (error) {
    console.error('Update guest error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Delete guest
const deleteGuest = async (req, res) => {
  try {
    const { eventId, guestId } = req.params;

    // Verify event ownership
    const eventCheck = await pool.query(
      'SELECT id FROM events WHERE id = $1 AND user_id = $2',
      [eventId, req.user.id]
    );

    if (eventCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const result = await pool.query(
      'DELETE FROM guests WHERE id = $1 AND event_id = $2 RETURNING id',
      [guestId, eventId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Guest not found' });
    }

    res.json({ message: 'Guest deleted successfully' });
  } catch (error) {
    console.error('Delete guest error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Mark invites as sent
const markInvitesSent = async (eventId, guestIds) => {
  try {
    await pool.query(
      `UPDATE guests
       SET invite_sent = true, invite_sent_at = NOW()
       WHERE event_id = $1 AND id = ANY($2::int[])`,
      [eventId, guestIds]
    );
  } catch (error) {
    console.error('Mark invites sent error:', error);
  }
};

module.exports = {
  getGuests,
  addGuest,
  addGuestsFromCSV,
  updateGuest,
  deleteGuest,
  markInvitesSent,
  normalizePhone
};
