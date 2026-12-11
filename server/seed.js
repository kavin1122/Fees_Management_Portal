import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import Admin from './models/Admin.js';
import AcademicYear from './models/AcademicYear.js';
import FeeStructure from './models/FeeStructure.js';
import { ensureStudentProfileForUser } from './utils/studentSync.js';

dotenv.config();

const seed = async () => {
  try {
    await connectDB();

    // 1. Ensure default admin user
    let adminUser = await User.findOne({ email: 'admin@example.com', role: 'admin' });
    if (!adminUser) {
      adminUser = await User.create({
        name: 'Accounts Administrator',
        email: 'admin@example.com',
        password: process.env.SEED_ADMIN_PASSWORD || 'admin123',
        role: 'admin',
      });
      console.log('Created default admin: admin@example.com');
    } else if (/\s+Accounts Admin$/i.test(adminUser.name || '')) {
      adminUser.name = 'Accounts Administrator';
      await adminUser.save();
    }

    const adminProfile = await Admin.findOne({ user: adminUser._id });
    if (!adminProfile) {
      await Admin.create({
        user: adminUser._id,
        fullName: adminUser.name,
        email: adminUser.email,
        employeeId: 'ACC-ADM-001',
        designation: 'Chief Accounts Officer',
      });
    } else if (/\s+Accounts Admin$/i.test(adminProfile.fullName || '')) {
      adminProfile.fullName = adminUser.name;
      await adminProfile.save();
    }

    // 2. Ensure Academic Years
    const existingYears = await AcademicYear.countDocuments();
    if (existingYears === 0) {
      await AcademicYear.create([
        {
          yearCode: '2025-2026',
          startDate: new Date('2025-06-01'),
          endDate: new Date('2026-05-31'),
          isCurrent: true,
          description: 'Academic Year 2025-2026',
        },
        {
          yearCode: '2026-2027',
          startDate: new Date('2026-06-01'),
          endDate: new Date('2027-05-31'),
          isCurrent: false,
          description: 'Academic Year 2026-2027',
        },
      ]);
      console.log('Seeded Academic Years.');
    }

    // 3. Ensure FeeStructure templates if none exist
    const fsCount = await FeeStructure.countDocuments();
    if (fsCount === 0) {
      const due = new Date();
      due.setDate(due.getDate() + 30);
      await FeeStructure.create([
        {
          title: 'Odd Semester Tuition Fee',
          category: 'Tuition Fees',
          academicYear: '2025-2026',
          department: 'ALL',
          semester: 5,
          amount: 45000,
          dueDate: due,
          description: 'Standard semester tuition fee',
          createdBy: adminUser._id,
        },
        {
          title: 'University Examination Fee',
          category: 'Examination Fees',
          academicYear: '2025-2026',
          department: 'ALL',
          semester: 5,
          amount: 3500,
          dueDate: due,
          description: 'Anna University end-semester exam fee',
          createdBy: adminUser._id,
        },
        {
          title: 'Computing & Engineering Lab Fee',
          category: 'Laboratory Fees',
          academicYear: '2025-2026',
          department: 'CSE',
          semester: 7,
          amount: 6000,
          dueDate: due,
          description: 'Laboratory & practical consumables',
          createdBy: adminUser._id,
        },
      ]);
      console.log('Seeded default FeeStructures.');
    }

    // 4. Migrate any existing student Users into Student & StudentFee records
    const studentUsers = await User.find({ role: 'student' });
    for (const u of studentUsers) {
      await ensureStudentProfileForUser(u);
    }
    console.log(`Verified ${studentUsers.length} student profile(s) synced.`);

    console.log('Seed completed successfully.');
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
};

seed();
