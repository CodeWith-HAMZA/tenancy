const express = require('express');
const router = express.Router();
const tenantMiddleware = require('../middleware/tenant.middleware');
const { getTenantDB } = require('../services/tenant.service');

// Students
router.get('/students', tenantMiddleware, async (req, res) => {
  try {
    const db = await getTenantDB(req.tenantId);
    const result = await db.query('SELECT * FROM students ORDER BY id');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/students', tenantMiddleware, async (req, res) => {
  try {
    const { name, email } = req.body;
    if (!name || !email) {
      return res.status(400).json({ error: 'name and email are required' });
    }
    const db = await getTenantDB(req.tenantId);
    const result = await db.query(
      'INSERT INTO students (name, email) VALUES ($1, $2) RETURNING *',
      [name, email]
    );
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Courses
router.get('/courses', tenantMiddleware, async (req, res) => {
  try {
    const db = await getTenantDB(req.tenantId);
    const result = await db.query('SELECT * FROM courses ORDER BY id');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/courses', tenantMiddleware, async (req, res) => {
  try {
    const { name, instructor } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'name is required' });
    }
    const db = await getTenantDB(req.tenantId);
    const result = await db.query(
      'INSERT INTO courses (name, instructor) VALUES ($1, $2) RETURNING *',
      [name, instructor || null]
    );
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;