const { masterDB, adminConfig, tenantPools } = require('../config/db.config');
const { Pool, Client } = require('pg');

async function createTenantDatabase(tenantName, dbName) {
  const client = new Client(adminConfig);

  try {
    await client.connect();

    console.log(`📦 Creating database: ${dbName}`);
    await client.query(`CREATE DATABASE "${dbName}"`); // Quoted to handle special chars
    console.log(`✅ Database ${dbName} created`);

    await client.end();

    const newDB = new Pool({
      host: 'localhost',
      port: 5432,
      database: dbName,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'admin',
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

    await newDB.query(`
      INSERT INTO students (name, email) VALUES
      ('${tenantName} Student 1', 'student1@${dbName}.com'),
      ('${tenantName} Student 2', 'student2@${dbName}.com');
      
      INSERT INTO courses (name, instructor) VALUES
      ('Introduction to Programming', 'Dr. Smith'),
      ('Database Systems', 'Dr. Johnson');
    `);

    await newDB.end();

    await masterDB.query(
      `INSERT INTO tenants (name, db_name, db_user, db_password) 
       VALUES ($1, $2, $3, $4)`,
      [tenantName, dbName, process.env.DB_USER || 'postgres', process.env.DB_PASSWORD || 'your_password']
    );

    console.log(`✅ Tenant ${tenantName} registered in master DB`);

    return { success: true, message: "Tenant created successfully" };
  } catch (error) {
    console.error("Error creating tenant:", error.message);

    // Cleanup on failure
    try {
      const cleanupClient = new Client(adminConfig);
      await cleanupClient.connect();
      await cleanupClient.query(`DROP DATABASE IF EXISTS "${dbName}"`);
      await cleanupClient.end();
    } catch (cleanupError) {
      console.error("Cleanup failed:", cleanupError.message);
    }

    throw error;
  }
}

async function getTenantDB(tenantId) {
  if (tenantPools[tenantId]) {
    return tenantPools[tenantId];
  }

  const result = await masterDB.query(
    "SELECT * FROM tenants WHERE id = $1 AND is_active = true",
    [tenantId]
  );

  if (result.rows.length === 0) {
    throw new Error("Tenant not found or inactive");
  }

  const tenant = result.rows[0];

  const pool = new Pool({
    host: tenant.db_host,
    port: tenant.db_port,
    database: tenant.db_name,
    user: tenant.db_user,
    password: "admin",
  });

  tenantPools[tenantId] = pool;
  return pool;
}

async function deleteTenant(tenantId) {
  const tenantResult = await masterDB.query(
    'SELECT db_name FROM tenants WHERE id = $1',
    [tenantId]
  );

  if (tenantResult.rows.length === 0) {
    throw new Error('Tenant not found');
  }

  const dbName = tenantResult.rows[0].db_name;

  // Close and remove pool if exists
  if (tenantPools[tenantId]) {
    await tenantPools[tenantId].end();
    delete tenantPools[tenantId];
  }

  // Drop database
  const client = new Client(adminConfig);
  await client.connect();
  await client.query(`DROP DATABASE IF EXISTS "${dbName}"`);
  await client.end();

  // Remove from master
  await masterDB.query('DELETE FROM tenants WHERE id = $1', [tenantId]);
}

module.exports = {
  createTenantDatabase,
  getTenantDB,
  deleteTenant
};