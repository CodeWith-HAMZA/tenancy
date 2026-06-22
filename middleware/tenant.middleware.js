function tenantMiddleware(req, res, next) {
  const tenantId = req.headers['x-tenant-id'];

  if (!tenantId) {
    return res.status(400).json({ error: 'x-tenant-id header is required' });
  }

  // Parse and validate
  const parsedId = parseInt(tenantId, 10);
  if (isNaN(parsedId)) {
    return res.status(400).json({ error: 'x-tenant-id must be a valid number' });
  }

  req.tenantId = parsedId;
  next();
}

module.exports = tenantMiddleware;