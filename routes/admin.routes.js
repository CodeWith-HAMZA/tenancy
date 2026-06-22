const express = require('express');
const router = express.Router();
const { masterDB } = require('../config/db.config');
const { createTenantDatabase, deleteTenant } = require('../services/tenant.service');

router.post('/tenants', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Tenant name is required' });
    }

    const dbName = name.toLowerCase().replace(/\s+/g, '_') + '_db';

    console.log(`\n🚀 Creating tenant: ${name}`);
    await createTenantDatabase(name, dbName);

    const result = await masterDB.query(
      'SELECT id, name, db_name, created_at FROM tenants WHERE db_name = $1',
      [dbName]
    );

    res.json({
      success: true,
      message: 'Tenant created automatically!',
      tenant: result.rows[0],
      instructions: `Use header: x-tenant-id: ${result.rows[0].id}`
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/tenants', async (req, res) => {
  try {
    const result = await masterDB.query(
      'SELECT id, name, db_name, is_active, created_at FROM tenants ORDER BY id'
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/tenants/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await deleteTenant(parseInt(id));

    res.json({ success: true, message: `Tenant ${id} and its database deleted` });
  } catch (error) {
    res.status(error.message.includes('not found') ? 404 : 500)
       .json({ error: error.message });
  }
});

module.exports = router;