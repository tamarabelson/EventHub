# EventHub

A WhatsApp-based event media collection platform. Event hosts create events, upload guest phone numbers, and the system automatically messages guests via WhatsApp inviting them to share photos/videos. All media gets collected and organized in a web dashboard.

## Features

- **User Authentication**: JWT-based registration and login
- **Event Management**: Create, update, and delete events with guest lists
- **Guest Management**: Add guests manually or via CSV upload
- **WhatsApp Integration**: Automated invitations and media collection via WhatsApp
- **Media Gallery**: View, organize, and download collected photos/videos
- **Scheduled Reminders**: Automatic 24h before and 24h after event reminders
- **Bulk Download**: Download all event media as a ZIP file

## Tech Stack

- **Frontend**: React
- **Backend**: Node.js / Express
- **PostgreSQL**: Supabase free tier (users, events, guests)
- **MongoDB**: Atlas free tier (media metadata)
- **File Storage**: Local disk storage served via Express static
- **WhatsApp**: whatsapp-web.js (Puppeteer-based automation)
- **Scheduling**: node-cron

## Prerequisites

1. **Supabase Account** (free tier): https://supabase.com
2. **MongoDB Atlas Account** (free tier): https://www.mongodb.com/atlas
3. **Docker & Docker Compose** (for containerized deployment)
4. **Node.js 18+** (for local development without Docker)

## Setup Instructions

### 1. Clone and Configure

```bash
cd EventHub

# Copy environment template
cp .env.example .env
```

### 2. Configure Environment Variables

Edit the `.env` file with your credentials:

```env
# PostgreSQL - Get from Supabase Dashboard > Settings > Database
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.YOUR_PROJECT.supabase.co:5432/postgres

# MongoDB - Get from Atlas Dashboard > Connect > Drivers
MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@cluster.mongodb.net/eventhub?retryWrites=true&w=majority

# JWT Secret - Generate a secure random string
JWT_SECRET=your-secure-random-string-at-least-32-chars
```

### 3. Set Up Supabase

1. Create a new project at https://supabase.com
2. Go to Settings > Database > Connection string
3. Copy the URI and add it to your `.env` file
4. The app will automatically create the required tables on first run

### 4. Set Up MongoDB Atlas

1. Create a free cluster at https://www.mongodb.com/atlas
2. Create a database user with read/write access
3. Add your IP to the access list (or use 0.0.0.0/0 for development)
4. Click Connect > Drivers and copy the connection string
5. Replace `<password>` with your database user password

### 5. Run with Docker Compose (Recommended)

```bash
# Start all services
docker-compose up --build

# Or run in background
docker-compose up -d --build
```

The services will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

### 6. WhatsApp Setup (QR Code Scanning)

On first run, you need to link your WhatsApp account:

1. Watch the backend logs:
   ```bash
   docker-compose logs -f backend
   ```

2. A QR code will appear in the terminal when the WhatsApp client initializes

3. Open WhatsApp on your phone:
   - Go to Settings > Linked Devices
   - Tap "Link a Device"
   - Scan the QR code from the terminal

4. Once authenticated, the session is saved to `.wwebjs_auth/` and persists across restarts

**Important WhatsApp Notes:**
- The WhatsApp session uses your personal/business WhatsApp number
- All messages are sent from this number
- Keep WhatsApp running on your phone to maintain the session
- Phone number format: Include country code without + (e.g., 15551234567 for US)

### 7. Alternative: Run Without Docker

```bash
# Backend
cd backend
npm install
cp .env.example .env
# Edit .env with your credentials
npm run dev

# Frontend (in a new terminal)
cd frontend
npm install
npm start
```

## Usage

### Creating an Event

1. Register/Login to your account
2. Click "Create Event" on the dashboard
3. Enter event details (name, date, description)
4. Add guests manually or upload a CSV file
5. Click "Create Event"

### CSV Format for Guest Upload

```csv
name,phone
John Doe,15551234567
Jane Smith,15559876543
```

### Sending Invitations

1. Open an event from the dashboard
2. Click "Send Invites" to message all guests who haven't received invites
3. Guests will receive a WhatsApp message inviting them to share media

### Collecting Media

When guests reply to the WhatsApp message with photos or videos:
1. The media is automatically downloaded
2. Saved to `/uploads/[eventId]/`
3. Metadata stored in MongoDB
4. Appears in the event's Media Gallery

### Downloading Media

1. Open an event
2. Go to the Media Gallery tab
3. Click "Download All" to get a ZIP file of all collected media

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `GET /api/auth/profile` - Get current user profile

### Events
- `GET /api/events` - List all events
- `GET /api/events/:id` - Get event details
- `POST /api/events` - Create event
- `PUT /api/events/:id` - Update event
- `DELETE /api/events/:id` - Delete event

### Guests
- `GET /api/guests/:eventId` - List event guests
- `POST /api/guests/:eventId` - Add guest
- `POST /api/guests/:eventId/csv` - Upload guests via CSV
- `DELETE /api/guests/:eventId/:guestId` - Remove guest

### Media
- `GET /api/media/:eventId` - List event media
- `GET /api/media/:eventId/stats` - Get media statistics
- `GET /api/media/:eventId/download` - Download all as ZIP
- `DELETE /api/media/:eventId/:mediaId` - Delete media item

### WhatsApp
- `GET /api/whatsapp/status` - Get WhatsApp connection status
- `POST /api/whatsapp/send-invites/:eventId` - Send invitations to all guests
- `POST /api/whatsapp/send-reminder/:eventId` - Send reminder to all guests

## Project Structure

```
EventHub/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── database.js       # PostgreSQL & MongoDB connections
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── eventController.js
│   │   │   ├── guestController.js
│   │   │   └── mediaController.js
│   │   ├── middleware/
│   │   │   └── auth.js           # JWT authentication
│   │   ├── models/
│   │   │   └── Media.js          # MongoDB media schema
│   │   ├── routes/
│   │   │   ├── auth.js
│   │   │   ├── events.js
│   │   │   ├── guests.js
│   │   │   ├── media.js
│   │   │   └── whatsapp.js
│   │   ├── services/
│   │   │   ├── whatsapp.js       # WhatsApp client & handlers
│   │   │   └── scheduler.js      # Cron job scheduler
│   │   ├── app.js
│   │   └── server.js
│   ├── uploads/                   # Media storage (gitignored)
│   ├── .wwebjs_auth/             # WhatsApp session (gitignored)
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Layout.js
│   │   │   └── Layout.css
│   │   ├── context/
│   │   │   └── AuthContext.js
│   │   ├── pages/
│   │   │   ├── Login.js
│   │   │   ├── Register.js
│   │   │   ├── Dashboard.js
│   │   │   ├── CreateEvent.js
│   │   │   └── EventDetail.js
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.js
│   │   └── index.js
│   ├── public/
│   │   └── index.html
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml
├── .env.example
└── README.md
```

## Scheduled Reminders

The system automatically sends reminders based on event dates:

- **24 hours before**: "Reminder: [event name] is tomorrow! Don't forget to share your photos & videos..."
- **24 hours after**: "Thanks for attending [event name]! Please share any photos or videos you captured..."

Reminders are checked hourly via node-cron.

## Troubleshooting

### WhatsApp QR Code Not Appearing

1. Check backend logs: `docker-compose logs backend`
2. Ensure Chromium dependencies are installed (handled by Docker)
3. Try removing `.wwebjs_auth/` and restarting

### WhatsApp Disconnects

1. Ensure your phone has internet connection
2. Check if WhatsApp Web session expired on your phone
3. Restart the backend to generate a new QR code

### Database Connection Errors

1. Verify your connection strings in `.env`
2. Ensure your IP is whitelisted in MongoDB Atlas
3. Check Supabase project status and credentials

### Media Not Saving

1. Ensure `/uploads` directory exists and is writable
2. Check Docker volume mappings
3. Verify MongoDB connection for metadata storage

## Security Considerations

- Never commit `.env` files with real credentials
- Use strong JWT secrets in production
- Consider rate limiting for production deployment
- The WhatsApp session file contains sensitive data - keep it secure
- Consider using a dedicated WhatsApp Business number for events

## License

MIT
