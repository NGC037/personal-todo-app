const dns = require('dns');
const mongoose = require('mongoose');

/**
 * Connect to MongoDB using the configured MONGO_URI.
 */
async function connectDB() {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error('MONGO_URI environment variable is required');
  }

  // On some Windows setups Node's c-ares resolver defaults to loopback (127.0.0.1),
  // causing querySrv ECONNREFUSED for mongodb+srv:// URIs.
  if (mongoUri.startsWith('mongodb+srv://')) {
    const servers = dns.getServers();
    const onlyLoopback =
      servers.length > 0 &&
      servers.every((addr) => addr === '127.0.0.1' || addr === '::1');
    if (onlyLoopback) {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    }
  }

  const conn = await mongoose.connect(mongoUri);
  console.log(`MongoDB connected: ${conn.connection.host}`);
  return conn;
}

module.exports = connectDB;
