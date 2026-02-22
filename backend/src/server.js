require('dotenv').config();

const app = require('./app');
const { connectPostgres, connectMongoDB, initializeDatabase } = require('./config/database');
const whatsappService = require('./services/whatsapp');
const schedulerService = require('./services/scheduler');

const PORT = process.env.PORT || 5000;

async function startServer() {
  console.log('\n=== EventHub Server Starting ===\n');

  // Connect to databases
  console.log('Connecting to databases...');
  const pgConnected = await connectPostgres();
  const mongoConnected = await connectMongoDB();

  if (!pgConnected || !mongoConnected) {
    console.error('\n✗ Failed to connect to one or more databases');
    console.error('Please check your environment variables and try again.');
    process.exit(1);
  }

  // Initialize database tables
  await initializeDatabase();

  // Start Express server
  app.listen(PORT, () => {
    console.log(`✓ Server running on http://localhost:${PORT}`);
  });

  // Initialize WhatsApp client
  try {
    await whatsappService.initialize();
  } catch (error) {
    console.error('✗ WhatsApp initialization error:', error.message);
    console.log('WhatsApp features will be unavailable until connected.');
  }

  // Initialize scheduler
  try {
    await schedulerService.initialize();
  } catch (error) {
    console.error('✗ Scheduler initialization error:', error.message);
  }

  console.log('\n=== EventHub Server Ready ===\n');
}

// Handle graceful shutdown
process.on('SIGTERM', async () => {
  console.log('\nReceived SIGTERM, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('\nReceived SIGINT, shutting down gracefully...');
  process.exit(0);
});

// Start the server
startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
