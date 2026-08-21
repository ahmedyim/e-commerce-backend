import User from "../models/User.js"; // Adjust path based on your folder structure
export const seedAdmin = async () => {
  try {
    const adminEmail = process.env.ADMIN_EMAIL || "admin@example.com";
    const adminPassword = process.env.ADMIN_PASSWORD || "Admin@123456";
    // Check if an admin user already exists
    const adminExists = await User.findOne({ role: "admin" });
    if (!adminExists) {
      console.log("⚙️No admin account found. Seeding initial admin user...");
      await User.create({
        firstName: "System",
        lastName: "Admin",
        email: adminEmail,
        password: adminPassword, // Password hashing is handled automatically by userSchema.pre('save')
        role: "admin",
        isEmailVerified: true,
        isActive: true,
        address: {
          city: "Addis Ababa",
          region: "Addis Ababa",
          country: "Ethiopia",
        },
      });

      console.log(`Default admin created successfully: ${adminEmail}`);
    }
  } catch (error) {
    console.error("Error seeding default admin user:", error.message);
  }
};