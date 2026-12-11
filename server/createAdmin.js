import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import Admin from './models/Admin.js';

dotenv.config();

const createAdmin = async () => {
  try {
    await connectDB();

    const existingAdmin = await User.findOne({ email: 'admin@example.com' });
    let user;
    if (existingAdmin) {
      if (/\s+Accounts Admin$/i.test(existingAdmin.name || '')) {
        existingAdmin.name = 'Accounts Administrator';
      }
      existingAdmin.password = process.env.SEED_ADMIN_PASSWORD || 'admin123';
      user = await existingAdmin.save();
      console.log('Admin already existed. Password reset to default.');
    } else {
      user = await User.create({
        name: 'Accounts Administrator',
        email: 'admin@example.com',
        password: process.env.SEED_ADMIN_PASSWORD || 'admin123',
        role: 'admin',
      });
      console.log('Admin user created successfully.');
    }

    const adminProfile = await Admin.findOne({ user: user._id });
    if (!adminProfile) {
      await Admin.create({
        user: user._id,
        fullName: user.name,
        email: user.email,
        designation: 'Accounts Administrator',
      });
    } else if (/\s+Accounts Admin$/i.test(adminProfile.fullName || '')) {
      adminProfile.fullName = user.name;
      await adminProfile.save();
    }

    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
};

createAdmin();
