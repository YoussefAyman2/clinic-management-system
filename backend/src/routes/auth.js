const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { AppError } = require('../middleware/errorHandler');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

// Login
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
  validate
], async (req, res, next) => {
  try {
    const { email, password, rememberMe } = req.body;

    const user = await req.prisma.user.findUnique({
      where: { email },
      include: {
        doctor: true,
        reception: true
      }
    });

    if (!user || !user.isActive) {
      throw new AppError('Invalid credentials', 401);
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      throw new AppError('Invalid credentials', 401);
    }

    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: rememberMe ? '30d' : process.env.JWT_EXPIRES_IN || '7d' }
    );

    // Log audit
    await req.prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'LOGIN',
        entity: 'User',
        entityId: user.id,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
        doctor: user.doctor,
        reception: user.reception
      }
    });
  } catch (error) {
    next(error);
  }
});

// Get current user
router.get('/me', async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('No token provided', 401);
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await req.prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        doctor: true,
        reception: true
      }
    });

    if (!user || !user.isActive) {
      throw new AppError('User not found', 401);
    }

    res.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
        doctor: user.doctor,
        reception: user.reception
      }
    });
  } catch (error) {
    next(error);
  }
});

// Seed admin user (one-time, no auth required - for initial setup only)
router.post('/seed-admin', async (req, res, next) => {
  try {
    const adminEmail = 'admin@clinic.com';
    const adminPassword = 'admin123';

    const existingAdmin = await req.prisma.user.findUnique({
      where: { email: adminEmail }
    });

    if (existingAdmin) {
      return res.json({ message: 'Admin user already exists', email: adminEmail });
    }

    const passwordHash = await bcrypt.hash(adminPassword, 12);

    const admin = await req.prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash,
        fullName: 'Youssef Ayman (System Administrator)',
        role: 'ADMIN',
        phone: '+201228216674',
        isActive: true
      }
    });

    console.log('✅ Admin user created via seed endpoint:', admin.email);
    res.json({ message: 'Admin user created successfully', email: adminEmail, password: adminPassword });
  } catch (error) {
    next(error);
  }
});

// Change password
router.post('/change-password', authMiddleware, [
  body('currentPassword').notEmpty(),
  body('newPassword').isLength({ min: 6 }),
  validate
], async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    const user = await req.prisma.user.findUnique({ where: { id: userId } });
    const isValid = await bcrypt.compare(currentPassword, user.passwordHash);

    if (!isValid) {
      throw new AppError('Current password is incorrect', 400);
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await req.prisma.user.update({
      where: { id: userId },
      data: { passwordHash }
    });

    await req.prisma.auditLog.create({
      data: {
        userId,
        action: 'PASSWORD_CHANGE',
        entity: 'User',
        entityId: userId,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;