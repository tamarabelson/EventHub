const cron = require('node-cron');
const { pool } = require('../config/database');
const whatsappService = require('./whatsapp');
const { updateEventStatuses } = require('../controllers/eventController');

class SchedulerService {
  constructor() {
    this.jobs = new Map();
  }

  async initialize() {
    console.log('Initializing scheduler service...');

    // Schedule job to run every hour to check for reminders
    cron.schedule('0 * * * *', async () => {
      await this.checkAndSendReminders();
    });

    // Schedule job to update event statuses every hour
    cron.schedule('30 * * * *', async () => {
      await updateEventStatuses();
    });

    // Run initial check on startup
    await this.checkAndSendReminders();
    await updateEventStatuses();

    console.log('✓ Scheduler service initialized');
  }

  async checkAndSendReminders() {
    try {
      const now = new Date();

      // Check for events happening in ~24 hours (23-25 hour window)
      const tomorrow24hBefore = new Date(now.getTime() + 23 * 60 * 60 * 1000);
      const tomorrow24hAfter = new Date(now.getTime() + 25 * 60 * 60 * 1000);

      // Find events happening tomorrow that haven't had reminders sent
      const upcomingEvents = await pool.query(
        `SELECT e.* FROM events e
         WHERE e.date >= $1 AND e.date <= $2
         AND e.status = 'upcoming'
         AND NOT EXISTS (
           SELECT 1 FROM event_reminders er
           WHERE er.event_id = e.id AND er.reminder_type = 'before'
         )`,
        [tomorrow24hBefore, tomorrow24hAfter]
      );

      for (const event of upcomingEvents.rows) {
        console.log(`Sending 24h before reminder for event: ${event.name}`);
        await this.sendEventReminders(event.id, 'before');
      }

      // Check for events that ended ~24 hours ago (23-25 hour window)
      const yesterday24hBefore = new Date(now.getTime() - 25 * 60 * 60 * 1000);
      const yesterday24hAfter = new Date(now.getTime() - 23 * 60 * 60 * 1000);

      // Find events that ended yesterday that haven't had post-event reminders
      const pastEvents = await pool.query(
        `SELECT e.* FROM events e
         WHERE e.date >= $1 AND e.date <= $2
         AND NOT EXISTS (
           SELECT 1 FROM event_reminders er
           WHERE er.event_id = e.id AND er.reminder_type = 'after'
         )`,
        [yesterday24hBefore, yesterday24hAfter]
      );

      for (const event of pastEvents.rows) {
        console.log(`Sending post-event reminder for event: ${event.name}`);
        await this.sendEventReminders(event.id, 'after');
      }

    } catch (error) {
      console.error('Error checking reminders:', error);
    }
  }

  async sendEventReminders(eventId, type) {
    try {
      if (!whatsappService.isReady) {
        console.log('WhatsApp not ready, skipping reminders');
        return;
      }

      const results = await whatsappService.sendBulkReminders(eventId, type);
      console.log(`Reminders sent for event ${eventId}:`, results);

      // Record that reminders were sent (create table if needed)
      await this.recordReminderSent(eventId, type);

    } catch (error) {
      console.error(`Error sending reminders for event ${eventId}:`, error);
    }
  }

  async recordReminderSent(eventId, type) {
    try {
      // Ensure the table exists
      await pool.query(`
        CREATE TABLE IF NOT EXISTS event_reminders (
          id SERIAL PRIMARY KEY,
          event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,
          reminder_type VARCHAR(50) NOT NULL,
          sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(event_id, reminder_type)
        )
      `);

      await pool.query(
        `INSERT INTO event_reminders (event_id, reminder_type)
         VALUES ($1, $2)
         ON CONFLICT (event_id, reminder_type) DO NOTHING`,
        [eventId, type]
      );
    } catch (error) {
      console.error('Error recording reminder:', error);
    }
  }

  // Manual trigger for testing
  async triggerReminder(eventId, type) {
    return await this.sendEventReminders(eventId, type);
  }
}

const schedulerService = new SchedulerService();
module.exports = schedulerService;
