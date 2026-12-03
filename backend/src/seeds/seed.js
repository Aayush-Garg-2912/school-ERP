const dotenv = require("dotenv");
const connectDB = require("../config/db");
const seedPermissions = require("./permissions.seed");
const seedRoles = require("./roles.seed");
const ensureSuperAdmin = require("../utils/ensureSuperAdmin");

dotenv.config();

const runSeed = async () => {
  try {
    await connectDB();

    await seedPermissions();
    await seedRoles();
    await ensureSuperAdmin();

    console.log("Database seeding completed successfully");

    process.exit(0);
  } catch (error) {
    console.error("Seeding failed:", error);
    process.exit(1);
  }
};

runSeed();