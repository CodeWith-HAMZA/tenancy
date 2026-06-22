const { masterDB, adminConfig } = require('../config/db.config');
const { Client } = require('pg');

async function initializeMasterDB() {
  const client = new Client(adminConfig);

  try {
    await client.connect();

    const dbCheck = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = 'master_db'"
    );

    if (dbCheck.rows.length === 0) {
      console.log("📦 Creating master_db...");
      await client.query("CREATE DATABASE master_db");
      console.log("✅ master_db created");
    }

    await client.end();

    await masterDB.query(`
      CREATE TABLE IF NOT EXISTS tenants (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        db_name VARCHAR(100) NOT NULL UNIQUE,
        db_user VARCHAR(100) NOT NULL,
        db_password VARCHAR(255) NOT NULL,
        db_host VARCHAR(255) DEFAULT 'localhost',
        db_port INTEGER DEFAULT 5432,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log("✅ Master database ready");
  } catch (error) {
    console.error("Error initializing master DB:", error.message);
    throw error;
  }
}

module.exports = { initializeMasterDB };