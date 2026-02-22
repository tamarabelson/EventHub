const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const fs = require('fs');
const path = require('path');
const { pool } = require('../config/database');
const Media = require('../models/Media');
const { normalizePhone } = require('../controllers/guestController');

class WhatsAppService {
  constructor() {
    this.client = null;
    this.status = 'disconnected';
    this.qrCode = null;
    this.isReady = false;
  }

  async initialize() {
    console.log('Initializing WhatsApp client...');

    this.client = new Client({
      authStrategy: new LocalAuth({
        dataPath: '.wwebjs_auth'
      }),
      puppeteer: {
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--disable-gpu'
        ]
      }
    });

    this.setupEventHandlers();
    await this.client.initialize();
  }

  setupEventHandlers() {
    // QR Code event
    this.client.on('qr', (qr) => {
      console.log('\n=== WhatsApp QR Code ===');
      console.log('Scan this QR code with your WhatsApp app:\n');
      qrcode.generate(qr, { small: true });
      this.qrCode = qr;
      this.status = 'qr_needed';
    });

    // Ready event
    this.client.on('ready', () => {
      console.log('✓ WhatsApp client is ready!');
      this.status = 'connected';
      this.isReady = true;
      this.qrCode = null;
    });

    // Authenticated event
    this.client.on('authenticated', () => {
      console.log('✓ WhatsApp authenticated');
      this.status = 'authenticated';
    });

    // Authentication failure
    this.client.on('auth_failure', (msg) => {
      console.error('✗ WhatsApp authentication failed:', msg);
      this.status = 'auth_failed';
    });

    // Disconnected
    this.client.on('disconnected', (reason) => {
      console.log('WhatsApp disconnected:', reason);
      this.status = 'disconnected';
      this.isReady = false;
    });

    // Incoming message
    this.client.on('message', async (message) => {
      await this.handleIncomingMessage(message);
    });
  }

  async handleIncomingMessage(message) {
    try {
      // Check if message has media
      if (!message.hasMedia) {
        return;
      }

      // Get sender phone number (remove @c.us suffix)
      const senderPhone = message.from.replace('@c.us', '');
      console.log(`Received media from: ${senderPhone}`);

      // Find guest and event
      const guestResult = await pool.query(
        `SELECT g.*, e.id as event_id, e.name as event_name
         FROM guests g
         JOIN events e ON g.event_id = e.id
         WHERE g.phone = $1
         AND e.status IN ('upcoming', 'active')
         ORDER BY e.date DESC
         LIMIT 1`,
        [senderPhone]
      );

      if (guestResult.rows.length === 0) {
        console.log(`Unknown sender or no active event: ${senderPhone}`);
        // Optionally send a response
        // await message.reply('Sorry, we could not find your event. Please contact the event host.');
        return;
      }

      const guest = guestResult.rows[0];
      const eventId = guest.event_id;

      // Download media
      const media = await message.downloadMedia();

      if (!media) {
        console.log('Failed to download media');
        return;
      }

      // Determine file type
      let fileType = 'image';
      if (media.mimetype.startsWith('video/')) {
        fileType = 'video';
      }

      // Create uploads directory if it doesn't exist
      const uploadsPath = process.env.UPLOADS_PATH || './uploads';
      const eventFolder = path.join(uploadsPath, eventId.toString());

      if (!fs.existsSync(eventFolder)) {
        fs.mkdirSync(eventFolder, { recursive: true });
      }

      // Generate filename
      const timestamp = Date.now();
      const extension = media.mimetype.split('/')[1] || 'jpg';
      const fileName = `${timestamp}-${senderPhone}.${extension}`;
      const filePath = path.join(eventFolder, fileName);

      // Save file to disk
      const buffer = Buffer.from(media.data, 'base64');
      fs.writeFileSync(filePath, buffer);

      console.log(`Saved media: ${filePath}`);

      // Save metadata to MongoDB
      const mediaDoc = new Media({
        eventId: eventId,
        eventName: guest.event_name,
        guestPhone: senderPhone,
        guestName: guest.name,
        filePath: `${eventId}/${fileName}`,
        fileName: fileName,
        fileType: fileType,
        fileSize: buffer.length,
        mimeType: media.mimetype,
        timestamp: new Date()
      });

      await mediaDoc.save();
      console.log(`Media metadata saved to MongoDB`);

      // Send thank you message
      await message.reply(`Thanks for sharing your ${fileType}! We've received it for ${guest.event_name}.`);

    } catch (error) {
      console.error('Error handling incoming message:', error);
    }
  }

  async sendInvitation(phone, guestName, eventName, eventDate, customMessage) {
    if (!this.isReady) {
      throw new Error('WhatsApp client is not ready');
    }

    const formattedDate = new Date(eventDate).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    let message = customMessage ||
      `Hi ${guestName}! You're invited to share your photos & videos from ${eventName} on ${formattedDate}. Reply to this message with your media and we'll collect everything for the host!`;

    // Replace placeholders if using custom message
    message = message
      .replace('[name]', guestName)
      .replace('[event name]', eventName)
      .replace('[date]', formattedDate);

    const chatId = `${phone}@c.us`;

    try {
      await this.client.sendMessage(chatId, message);
      console.log(`Invitation sent to ${phone}`);
      return true;
    } catch (error) {
      console.error(`Failed to send invitation to ${phone}:`, error);
      throw error;
    }
  }

  async sendReminder(phone, guestName, eventName, type = 'before') {
    if (!this.isReady) {
      throw new Error('WhatsApp client is not ready');
    }

    let message;
    if (type === 'before') {
      message = `Reminder: ${eventName} is tomorrow! Don't forget to share your photos & videos with us after the event.`;
    } else {
      message = `Thanks for attending ${eventName}! Please share any photos or videos you captured. We'd love to collect them for the host.`;
    }

    const chatId = `${phone}@c.us`;

    try {
      await this.client.sendMessage(chatId, message);
      console.log(`Reminder sent to ${phone}`);
      return true;
    } catch (error) {
      console.error(`Failed to send reminder to ${phone}:`, error);
      throw error;
    }
  }

  async sendBulkInvitations(eventId) {
    if (!this.isReady) {
      throw new Error('WhatsApp client is not ready');
    }

    // Get event details
    const eventResult = await pool.query(
      'SELECT * FROM events WHERE id = $1',
      [eventId]
    );

    if (eventResult.rows.length === 0) {
      throw new Error('Event not found');
    }

    const event = eventResult.rows[0];

    // Get guests who haven't received invites
    const guestsResult = await pool.query(
      'SELECT * FROM guests WHERE event_id = $1 AND invite_sent = false',
      [eventId]
    );

    const results = {
      sent: [],
      failed: []
    };

    for (const guest of guestsResult.rows) {
      try {
        await this.sendInvitation(
          guest.phone,
          guest.name,
          event.name,
          event.date,
          event.welcome_message
        );

        // Mark as sent
        await pool.query(
          'UPDATE guests SET invite_sent = true, invite_sent_at = NOW() WHERE id = $1',
          [guest.id]
        );

        results.sent.push(guest.phone);

        // Add delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 2000));

      } catch (error) {
        results.failed.push({ phone: guest.phone, error: error.message });
      }
    }

    return results;
  }

  async sendBulkReminders(eventId, type = 'before') {
    if (!this.isReady) {
      throw new Error('WhatsApp client is not ready');
    }

    // Get event details
    const eventResult = await pool.query(
      'SELECT * FROM events WHERE id = $1',
      [eventId]
    );

    if (eventResult.rows.length === 0) {
      throw new Error('Event not found');
    }

    const event = eventResult.rows[0];

    // Get all guests
    const guestsResult = await pool.query(
      'SELECT * FROM guests WHERE event_id = $1',
      [eventId]
    );

    const results = {
      sent: [],
      failed: []
    };

    for (const guest of guestsResult.rows) {
      try {
        await this.sendReminder(guest.phone, guest.name, event.name, type);
        results.sent.push(guest.phone);

        // Add delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 2000));

      } catch (error) {
        results.failed.push({ phone: guest.phone, error: error.message });
      }
    }

    return results;
  }

  getStatus() {
    return {
      status: this.status,
      isReady: this.isReady,
      qrCode: this.qrCode
    };
  }
}

// Export singleton instance
const whatsappService = new WhatsAppService();
module.exports = whatsappService;
