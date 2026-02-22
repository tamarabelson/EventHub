const { pool } = require('../config/database');
const Media = require('../models/Media');

// Get all events for current user
const getEvents = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT e.*,
        (SELECT COUNT(*) FROM guests g WHERE g.event_id = e.id) as guest_count
       FROM events e
       WHERE e.user_id = $1
       ORDER BY e.date DESC`,
      [req.user.id]
    );

    // Get media counts from MongoDB
    const eventsWithMedia = await Promise.all(
      result.rows.map(async (event) => {
        const mediaCount = await Media.countDocuments({ eventId: event.id });
        return { ...event, media_count: mediaCount };
      })
    );

    res.json({ events: eventsWithMedia });
  } catch (error) {
    console.error('Get events error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Get single event by ID
const getEvent = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT e.*,
        (SELECT COUNT(*) FROM guests g WHERE g.event_id = e.id) as guest_count
       FROM events e
       WHERE e.id = $1 AND e.user_id = $2`,
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const event = result.rows[0];

    // Get media count from MongoDB
    const mediaCount = await Media.countDocuments({ eventId: parseInt(id) });
    event.media_count = mediaCount;

    res.json({ event });
  } catch (error) {
    console.error('Get event error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Create new event
const createEvent = async (req, res) => {
  try {
    const { name, date, description, welcome_message } = req.body;

    if (!name || !date) {
      return res.status(400).json({ error: 'Name and date are required' });
    }

    const result = await pool.query(
      `INSERT INTO events (user_id, name, date, description, welcome_message, status)
       VALUES ($1, $2, $3, $4, $5, 'upcoming')
       RETURNING *`,
      [req.user.id, name, date, description || null, welcome_message || null]
    );

    res.status(201).json({
      message: 'Event created successfully',
      event: result.rows[0]
    });
  } catch (error) {
    console.error('Create event error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Update event
const updateEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, date, description, welcome_message, status } = req.body;

    // Check ownership
    const checkResult = await pool.query(
      'SELECT id FROM events WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const result = await pool.query(
      `UPDATE events
       SET name = COALESCE($1, name),
           date = COALESCE($2, date),
           description = COALESCE($3, description),
           welcome_message = COALESCE($4, welcome_message),
           status = COALESCE($5, status)
       WHERE id = $6 AND user_id = $7
       RETURNING *`,
      [name, date, description, welcome_message, status, id, req.user.id]
    );

    res.json({
      message: 'Event updated successfully',
      event: result.rows[0]
    });
  } catch (error) {
    console.error('Update event error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Delete event
const deleteEvent = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      'DELETE FROM events WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    // Also delete media metadata from MongoDB
    await Media.deleteMany({ eventId: parseInt(id) });

    res.json({ message: 'Event deleted successfully' });
  } catch (error) {
    console.error('Delete event error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Update event status based on date
const updateEventStatuses = async () => {
  try {
    const now = new Date();
    const oneDayFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // Mark events as active if they're happening today
    await pool.query(
      `UPDATE events SET status = 'active'
       WHERE status = 'upcoming' AND date <= $1 AND date > $2`,
      [oneDayFromNow, oneDayAgo]
    );

    // Mark events as completed if they ended more than 24h ago
    await pool.query(
      `UPDATE events SET status = 'completed'
       WHERE status IN ('upcoming', 'active') AND date < $1`,
      [oneDayAgo]
    );
  } catch (error) {
    console.error('Update event statuses error:', error);
  }
};

module.exports = {
  getEvents,
  getEvent,
  createEvent,
  updateEvent,
  deleteEvent,
  updateEventStatuses
};
