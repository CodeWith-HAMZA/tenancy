const { Pool, Client } = require('pg');

const masterDB = new Pool({
  host: 'localhost',
  port: 5432,
  database: 'master_db',
  user: 'postgres',
  password: 'your_password'
});

// Admin connection (for creating databases)
const adminConfig = {
  host: 'localhost',
  port: 5432,
  database: 'postgres', // Connect to default postgres DB
  user: 'postgres',
  password: 'admin'
};

const tenantPools = {};

// STARTUP: AUTO-CREATE MASTER DB & TABLE
async function initializeMasterDB() {
  const client = new Client(adminConfig);

  try {
    await client.connect();

    // Check if master_db exists
    const dbCheck = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = 'master_db'"
    );

    if (dbCheck.rows.length === 0) {
      console.log("📦 Creating master_db...");
      await client.query("CREATE DATABASE master_db");
      console.log("✅ master_db created");
    }

    await client.end();

    // Create tenants table in master_db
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
  }
}

// AUTO-CREATE TENANT DATABASE & TABLES
async function createTenantDatabase(tenantName, dbName) {
  const client = new Client(adminConfig);

  try {
    await client.connect();

    // Step 1: Create database
    console.log(`📦 Creating database: ${dbName}`);
    await client.query(`CREATE DATABASE ${dbName}`);
    console.log(`✅ Database ${dbName} created`);

    await client.end();

    // Step 2: Connect to new database and create tables
    const newDB = new Pool({
      host: "localhost",
      port: 5432,
      database: dbName,
      user: "postgres",
      password: "your_password",
    });

    console.log(`📋 Creating tables in ${dbName}...`);

    await newDB.query(`
      CREATE TABLE students (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE courses (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        instructor VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Add some sample data
    await newDB.query(`
      INSERT INTO students (name, email) VALUES
      ('${tenantName} Student 1', 'student1@${dbName}.com'),
      ('${tenantName} Student 2', 'student2@${dbName}.com');
      
      INSERT INTO courses (name, instructor) VALUES
      ('Introduction to Programming', 'Dr. Smith'),
      ('Database Systems', 'Dr. Johnson');
    `);

    await newDB.end();

    console.log(`✅ Tables created and sample data added to ${dbName}`);

    // Step 3: Save to master database
    await masterDB.query(
      `INSERT INTO tenants (name, db_name, db_user, db_password) 
       VALUES ($1, $2, $3, $4)`,
      [tenantName, dbName, "postgres", "your_password"]
    );

    console.log(`✅ Tenant ${tenantName} registered in master DB`);

    return { success: true, message: "Tenant created successfully" };
  } catch (error) {
    console.error("Error creating tenant:", error.message);

    // Cleanup: Try to drop database if it was created
    try {
      const cleanupClient = new Client(adminConfig);
      await cleanupClient.connect();
      await cleanupClient.query(`DROP DATABASE IF EXISTS ${dbName}`);
      await cleanupClient.end();
    } catch (cleanupError) {
      // Ignore cleanup errors
    }

    throw new Error(`Failed to create tenant: ${error.message}`);
  }
}

// GET TENANT DATABASE CONNECTION
async function getTenantDB(tenantId) {
  if (tenantPools[tenantId]) {
    return tenantPools[tenantId];
  }

  const result = await masterDB.query(
    "SELECT * FROM tenants WHERE id = $1 AND is_active = true",
    [tenantId]
  );

  if (result.rows.length === 0) {
    throw new Error("Tenant not found");
  }

  const tenant = result.rows[0];

  const pool = new Pool({
    host: tenant.db_host,
    port: tenant.db_port,
    database: tenant.db_name,
    user: tenant.db_user,
    password: tenant.db_password,
  });

  tenantPools[tenantId] = pool;
  return pool;
}

module.exports = { initializeMasterDB };
