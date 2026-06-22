const express = require("express");
require("dotenv").config();

const adminRoutes = require("./routes/admin.routes");
const tenantRoutes = require("./routes/tenant.routes");
const { initializeMasterDB } = require("./utils/initializeMaster");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

// Routes
app.use("/admin", adminRoutes);
app.use("/", tenantRoutes);

async function startServer() {
  try {
    await initializeMasterDB();

    app.listen(PORT, () => {
      console.log(`\n✅ Server running on http://localhost:${PORT}`);
      console.log(`\n📖 Open http://localhost:${PORT} in browser for instructions`);
      console.log(`\n🧪 Quick Test Commands:`);
      console.log(`\n1. Create tenant:`);
      console.log(`   curl -X POST http://localhost:${PORT}/admin/tenants -H "Content-Type: application/json" -d '{"name":"University A"}'`);
      console.log(`\n2. List tenants:`);
      console.log(`   curl http://localhost:${PORT}/admin/tenants`);
      console.log(`\n3. Get students (use tenant ID from step 1):`);
      console.log(`   curl http://localhost:${PORT}/students -H "x-tenant-id: 1"`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

startServer();