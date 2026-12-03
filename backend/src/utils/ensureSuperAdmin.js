const Role = require("../models/Role");
const User = require("../models/User");
const Permission = require("../models/Permission");
const { hashPassword } = require("../utils/password");

/**
 * Ensures the `super_admin` Role and default Super Admin user exist on startup/seed.
 * Safe and idempotent across restarts.
 */
const ensureSuperAdmin = async () => {
  try {
    const allPermissions = await Permission.find().select("_id");
    const superRole = await Role.findOneAndUpdate(
      { name: "super_admin" },
      {
        name: "super_admin",
        description:
          "Platform-wide Super Admin with access to all schools and granular feature/sub-feature management",
        permissions: allPermissions.map((p) => p._id),
      },
      { upsert: true, new: true }
    );

    const superEmail = (
      process.env.SUPER_ADMIN_EMAIL || "superadmin@erp.com"
    )
      .trim()
      .toLowerCase();
    const superPassword =
      process.env.SUPER_ADMIN_PASSWORD || "Password123!";
    const superName = process.env.SUPER_ADMIN_NAME || "Platform Super Admin";

    let superUser = await User.findOne({ email: superEmail });
    if (!superUser) {
      superUser = await User.findOne({ role: superRole._id });
    }

    if (!superUser) {
      await User.create({
        school: null,
        name: superName,
        email: superEmail,
        username: "superadmin",
        password: await hashPassword(superPassword),
        role: superRole._id,
        isActive: true,
        isEmailVerified: true,
      });
      console.log(`Super Admin provisioned: ${superEmail}`);
    } else if (String(superUser.role) !== String(superRole._id)) {
      superUser.role = superRole._id;
      superUser.school = null;
      await superUser.save({ validateBeforeSave: false });
    }
  } catch (err) {
    console.error("ensureSuperAdmin warning:", err.message);
  }
};

module.exports = ensureSuperAdmin;
