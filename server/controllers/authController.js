import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import User from '../models/User.js';
import Student from '../models/Student.js';
import Admin from '../models/Admin.js';
import {
  ensureStudentProfileForUser,
  notifyAllAdmins,
  createAuditLog,
  semesterToYearLabel,
} from '../utils/studentSync.js';

const generateToken = (id, role) =>
  jwt.sign({ id, role }, process.env.JWT_SECRET || 'supersecretfeemanagementkey', {
    expiresIn: '30d',
  });

const setTokenCookie = (res, token) => {
  res.cookie('jwt', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
};

export const registerStudent = async (req, res) => {
  try {
    const {
      fullName,
      registerNumber,
      email,
      mobileNumber,
      department,
      academicYear,
      currentSemester,
      admissionYear,
      dob,
      password,
    } = req.body;

    if (!fullName || !registerNumber || !email || !department || !password) {
      return res.status(400).json({
        message: 'Full Name, Register Number, Email, Department, and Password are required.',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }

    const cleanReg = String(registerNumber).trim().toUpperCase();
    const cleanEmail = String(email).trim().toLowerCase();

    const existingUser = await User.findOne({
      $or: [{ email: cleanEmail }, { rollNumber: cleanReg }],
    });
    if (existingUser) {
      return res.status(409).json({
        message: 'A student with this Register Number or Email is already registered.',
      });
    }

    const sem = Number(currentSemester) || 1;
    const admYear = Number(admissionYear) || new Date().getFullYear();
    const acadYear = academicYear || '2025-2026';

    const user = await User.create({
      role: 'student',
      name: String(fullName).trim(),
      rollNumber: cleanReg,
      email: cleanEmail,
      password,
      dob: dob || '',
      department: String(department).trim().toUpperCase(),
      year: semesterToYearLabel(sem),
      academicYear: acadYear,
      currentSemester: sem,
      admissionYear: admYear,
      phone: mobileNumber || '',
    });

    const student = await Student.create({
      user: user._id,
      fullName: user.name,
      registerNumber: cleanReg,
      email: cleanEmail,
      mobileNumber: mobileNumber || '',
      dob: dob || '',
      department: user.department,
      academicYear: acadYear,
      currentSemester: sem,
      admissionYear: admYear,
      yearOfStudy: semesterToYearLabel(sem),
    });

    await notifyAllAdmins({
      type: 'NEW_STUDENT_REGISTRATION',
      title: 'New Student Registered',
      message: `${student.fullName} (${student.registerNumber} - ${student.department}) registered on the portal.`,
      link: '/admin/students',
      metadata: { studentId: student._id, registerNumber: student.registerNumber },
    });

    await createAuditLog({
      req,
      actor: user,
      action: 'STUDENT_REGISTERED',
      entityType: 'Student',
      entityId: student._id,
      details: { registerNumber: student.registerNumber, department: student.department },
    });

    const token = generateToken(user._id, user.role);
    setTokenCookie(res, token);

    res.status(201).json({
      _id: user._id,
      studentId: student._id,
      name: user.name,
      role: user.role,
      email: user.email,
      rollNumber: user.rollNumber,
      department: student.department,
      currentSemester: student.currentSemester,
      academicYear: student.academicYear,
      token,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const registerAdmin = async (req, res) => {
  try {
    const { name, email, password, adminSecretKey, designation, employeeId, mobileNumber } =
      req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const adminCount = await User.countDocuments({ role: 'admin' });
    const configuredKey = process.env.ADMIN_REGISTRATION_KEY || '';
    const isAuthorizedAdminCreator = req.user?.role === 'admin';

    if (adminCount > 0 && !isAuthorizedAdminCreator && adminSecretKey !== configuredKey) {
      return res.status(403).json({
        message: 'Valid Admin Registration Key is required to create an admin account.',
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const userExists = await User.findOne({ email: cleanEmail });
    if (userExists) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const user = await User.create({
      name: String(name).trim(),
      email: cleanEmail,
      password,
      role: 'admin',
      phone: mobileNumber || '',
    });

    const adminProfile = await Admin.create({
      user: user._id,
      fullName: user.name,
      email: user.email,
      employeeId: employeeId || undefined,
      designation: designation || 'Accounts Administrator',
      mobileNumber: mobileNumber || '',
    });

    await createAuditLog({
      req,
      actor: req.user || user,
      action: 'ADMIN_CREATED',
      entityType: 'Admin',
      entityId: adminProfile._id,
      details: { email: user.email },
    });

    const token = generateToken(user._id, user.role);
    if (!isAuthorizedAdminCreator) {
      setTokenCookie(res, token);
    }

    res.status(201).json({
      _id: user._id,
      adminId: adminProfile._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const loginUser = async (req, res) => {
  try {
    const { loginId, password, role } = req.body;
    if (!loginId || !password) {
      return res.status(400).json({ message: 'Login ID and password are required.' });
    }

    const cleanId = String(loginId).trim();
    let user;

    if (role === 'admin') {
      user = await User.findOne({ email: cleanId.toLowerCase(), role: 'admin' });
    } else {
      user = await User.findOne({
        role: 'student',
        $or: [{ rollNumber: cleanId.toUpperCase() }, { email: cleanId.toLowerCase() }],
      });

      if (!user) {
        const escapedId = cleanId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const nameMatches = await User.find({
          role: 'student',
          name: new RegExp(`^${escapedId}$`, 'i'),
        }).limit(2);
        user = nameMatches.length === 1 ? nameMatches[0] : null;
      }
    }

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (user.isActive === false) {
      return res.status(403).json({ message: 'Account is deactivated. Contact administrator.' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    user.lastLogin = new Date();
    await user.save();

    let extra = {};
    if (user.role === 'student') {
      const student = await ensureStudentProfileForUser(user);
      if (student) {
        extra = {
          studentId: student._id,
          department: student.department,
          currentSemester: student.currentSemester,
          academicYear: student.academicYear,
        };
      }
    } else if (user.role === 'admin') {
      let adminProfile = await Admin.findOne({ user: user._id });
      if (!adminProfile) {
        adminProfile = await Admin.create({
          user: user._id,
          fullName: user.name,
          email: user.email,
        });
      }
      extra = { adminId: adminProfile._id, designation: adminProfile.designation };
    }

    const token = generateToken(user._id, user.role);
    setTokenCookie(res, token);

    res.json({
      _id: user._id,
      name: user.name,
      role: user.role,
      email: user.email,
      rollNumber: user.rollNumber,
      ...extra,
      token,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const logoutUser = (req, res) => {
  res.cookie('jwt', '', { httpOnly: true, expires: new Date(0) });
  res.status(200).json({ message: 'Logged out successfully' });
};

export const getMe = async (req, res) => {
  try {
    const user = req.user;
    if (user.role === 'student') {
      const student = await ensureStudentProfileForUser(user);
      return res.json({ user, student });
    }
    const adminProfile = await Admin.findOne({ user: user._id });
    return res.json({ user, admin: adminProfile });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new passwords are required.' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const user = await User.findById(req.user._id);
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }

    user.password = newPassword;
    await user.save();

    await createAuditLog({
      req,
      actor: user,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user._id,
    });

    res.json({ message: 'Password updated successfully.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const forgotPassword = async (req, res) => {
  try {
    const { identifier } = req.body;
    if (!identifier) {
      return res.status(400).json({ message: 'Please enter your Email or Register Number.' });
    }

    const clean = String(identifier).trim();
    const user = await User.findOne({
      $or: [{ email: clean.toLowerCase() }, { rollNumber: clean.toUpperCase() }],
    });

    if (!user) {
      return res.status(404).json({ message: 'No account found with that Email or Register Number.' });
    }

    const resetToken = crypto.randomBytes(24).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    const resetUrl = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password/${resetToken}`;
    let emailSent = false;

    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT) || 587,
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        });
        await transporter.sendMail({
          from: process.env.SMTP_FROM || process.env.SMTP_USER,
          to: user.email,
          subject: 'Fee Management Portal - Password Reset Request',
          text: `Reset your password using this link (valid for 15 minutes): ${resetUrl}`,
        });
        emailSent = true;
      } catch (mailErr) {
        console.warn('SMTP send failed:', mailErr.message);
      }
    }

    res.json({
      message: emailSent
        ? `Password reset instructions sent to ${user.email}.`
        : 'Password reset token generated (valid for 15 minutes).',
      ...(process.env.NODE_ENV !== 'production' && !emailSent ? { resetToken } : {}),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired password reset token.' });
    }

    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    await createAuditLog({
      req,
      actor: user,
      action: 'PASSWORD_RESET',
      entityType: 'User',
      entityId: user._id,
    });

    res.json({ message: 'Password has been reset successfully. You can now log in.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
