const express = require('express');
const bcrypt = require('bcryptjs');
const { body, query, validationResult } = require('express-validator');
const { AppError } = require('../middleware/errorHandler');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

// Get active doctors (accessible by DOCTOR role for visit forms)
router.get('/doctors', async (req, res, next) => {
  try {
    const doctors = await req.prisma.user.findMany({
      where: {
        role: 'DOCTOR',
        isActive: true
      },
      orderBy: { fullName: 'asc' },
      select: {
        id: true,
        fullName: true,
        email: true,
        doctor: {
          select: {
            id: true,
            specialization: true,
            commissionRate: true
          }
        }
      }
    });

    // Return doctors with their doctor profile info
    const formattedDoctors = doctors
      .filter(u => u.doctor)
      .map(u => ({
        id: u.doctor.id,
        name: u.fullName,
        email: u.email,
        specialization: u.doctor.specialization,
        commissionRate: u.doctor.commissionRate
      }));

    res.json(formattedDoctors);
  } catch (error) {
    next(error);
  }
});

// All routes require ADMIN or RECEPTION role
router.use(requireRole('ADMIN', 'RECEPTION'));

// Get all users with pagination and filters
router.get('/', [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('role').optional({ values: 'falsy' }).isIn(['ADMIN', 'RECEPTION', 'DOCTOR']),
  query('search').optional({ values: 'falsy' }).isString(),
  query('isActive').optional({ values: 'falsy' }).isBoolean(),
  validate
], async (req, res, next) => {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 20;
    const skip = (page - 1) * limit;

    const where = {};
    if (req.query.role) where.role = req.query.role;
    if (req.query.isActive !== undefined) where.isActive = req.query.isActive === 'true';
    if (req.query.search) {
      where.OR = [
        { fullName: { contains: req.query.search } },
        { email: { contains: req.query.search } }
      ];
    }

    const [users, total] = await Promise.all([
      req.prisma.user.findMany({
        where,
        include: {
          doctor: true,
          reception: true
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit
      }),
      req.prisma.user.count({ where })
    ]);

    // Remove password hashes
    const sanitizedUsers = users.map(({ passwordHash, ...user }) => user);

    res.json({
      users: sanitizedUsers,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    next(error);
  }
});

// Create user
router.post('/', [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }),
  body('fullName').notEmpty().trim(),
  body('role').isIn(['ADMIN', 'RECEPTION', 'DOCTOR']),
  body('phone').optional().isString(),
  validate
], async (req, res, next) => {
  try {
    const { email, password, fullName, role, phone } = req.body;

    const existing = await req.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new AppError('Email already registered', 400);
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await req.prisma.user.create({
      data: {
        email,
        passwordHash,
        fullName,
        role,
        phone,
        createdById: req.user.id
      },
      include: { doctor: true, reception: true }
    });

    // Create doctor or reception profile if needed
    if (role === 'DOCTOR') {
      await req.prisma.doctor.create({
        data: {
          userId: user.id,
          specialization: 'General',
          licenseNumber: `DOC-${user.id.slice(-6)}`,
          commissionRate: req.body.doctorData?.commissionRate || 0
        }
      });
    } else if (role === 'RECEPTION') {
      await req.prisma.reception.create({
        data: { userId: user.id }
      });
    }

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'CREATE_USER',
        entity: 'User',
        entityId: user.id,
        oldData: JSON.stringify({ email, fullName, role }),
        newData: JSON.stringify({ email, fullName, role }),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    const { passwordHash: _, ...sanitizedUser } = user;
    res.status(201).json(sanitizedUser);
  } catch (error) {
    next(error);
  }
});

// Get user by ID
router.get('/:id', async (req, res, next) => {
  try {
    const user = await req.prisma.user.findUnique({
      where: { id: req.params.id },
      include: { doctor: true, reception: true }
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    const { passwordHash, ...sanitizedUser } = user;
    res.json(sanitizedUser);
  } catch (error) {
    next(error);
  }
});

// Update user
router.put('/:id', [
  body('fullName').optional().notEmpty().trim(),
  body('phone').optional().isString(),
  body('role').optional().isIn(['ADMIN', 'RECEPTION', 'DOCTOR']),
  body('isActive').optional().isBoolean(),
  validate
], async (req, res, next) => {
  try {
    const { fullName, phone, role, isActive, doctorData } = req.body;
    const userId = req.params.id;

    const user = await req.prisma.user.findUnique({ where: { id: userId }, include: { doctor: true } });
    if (!user) {
      throw new AppError('User not found', 404);
    }

    const updated = await req.prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: userId },
        data: { fullName, phone, role, isActive },
        include: { doctor: true, reception: true }
      });

      if (role === 'DOCTOR' && doctorData && typeof doctorData.commissionRate !== 'undefined') {
        await tx.doctor.update({
          where: { id: u.doctor?.id || user.doctor?.id },
          data: { commissionRate: parseFloat(doctorData.commissionRate) }
        });
      }

      return u;
    });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'UPDATE_USER',
        entity: 'User',
        entityId: userId,
        oldData: JSON.stringify({ fullName: user.fullName, phone: user.phone, role: user.role, isActive: user.isActive }),
        newData: JSON.stringify({ fullName: user.fullName, phone: user.phone, role: user.role, isActive: user.isActive }),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    const { passwordHash, ...sanitizedUser } = updated;
    res.json(sanitizedUser);
  } catch (error) {
    next(error);
  }
});

// Delete user (soft delete - deactivate)
router.delete('/:id', async (req, res, next) => {
  try {
    const userId = req.params.id;

    if (userId === req.user.id) {
      throw new AppError('Cannot delete your own account', 400);
    }

    const user = await req.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new AppError('User not found', 404);
    }

    await req.prisma.user.update({
      where: { id: userId },
      data: { isActive: false }
    });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'DEACTIVATE_USER',
        entity: 'User',
        entityId: userId,
        oldData: JSON.stringify({ isActive: user.isActive }),
        newData: JSON.stringify({ isActive: user.isActive }),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.json({ message: 'User deactivated successfully' });
  } catch (error) {
    next(error);
  }
});

// Update doctor commission rate
router.put('/doctors/:id/commission', [
  body('commissionRate').isFloat({ min: 0, max: 100 }),
  validate
], async (req, res, next) => {
  try {
    const { commissionRate } = req.body;

    const doctor = await req.prisma.doctor.findUnique({
      where: { id: req.params.id },
      include: { user: true }
    });

    if (!doctor) {
      throw new AppError('Doctor not found', 404);
    }

    await req.prisma.doctor.update({
      where: { id: req.params.id },
      data: { commissionRate }
    });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'UPDATE_COMMISSION_RATE',
        entity: 'Doctor',
        entityId: doctor.id,
        oldData: JSON.stringify({ commissionRate: doctor.commissionRate }),
        newData: JSON.stringify({ commissionRate }),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.json({ message: 'Commission rate updated successfully' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;