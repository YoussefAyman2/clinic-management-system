const express = require('express');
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

// All roles can access patient routes, but with different permissions
// ADMIN, RECEPTION: full access
// DOCTOR: read-only access to their patients

// Get all patients with pagination and search
router.get('/', [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('search').optional().isString(),
  validate
], async (req, res, next) => {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 20;
    const skip = (page - 1) * limit;

    const where = {};

    // Doctor can only see their own patients
    if (req.user.role === 'DOCTOR') {
      const doctor = req.user.doctor;
      if (!doctor) {
        throw new AppError('Doctor profile not found', 403);
      }
      where.visits = { some: { doctorId: doctor.id } };
    }

    if (req.query.search) {
      const searchTerm = req.query.search;
      where.OR = [
        { fullName: { contains: searchTerm } },
        { phone: { contains: searchTerm } },
        { patientId: { contains: searchTerm } }
      ];
    }

    const [patients, total] = await Promise.all([
      req.prisma.patient.findMany({
        where,
        include: {
          visits: {
            include: { doctor: { include: { user: true } } },
            orderBy: { visitDate: 'desc' },
            take: 5
          },
          _count: { select: { visits: true } }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit
      }),
      req.prisma.patient.count({ where })
    ]);

    res.json({
      patients,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    next(error);
  }
});

// Create patient (ADMIN, RECEPTION)
router.post('/', requireRole('ADMIN', 'RECEPTION'), [
  body('fullName').notEmpty().trim(),
  body('phone').notEmpty(),
  body('dateOfBirth').optional({ values: 'falsy' }).isISO8601(),
  body('age').optional({ values: 'falsy' }).isInt({ min: 0, max: 150 }),
  body('address').optional().isString(),
  body('mainComplaint').optional().isString(),
  body('medicalNotes').optional().isString(),
  validate
], async (req, res, next) => {
  try {
    const { fullName, phone, dateOfBirth, age, address, mainComplaint, medicalNotes } = req.body;

    // Check if patient already exists by phone
    const existing = await req.prisma.patient.findFirst({
      where: { phone }
    });

    if (existing) {
      throw new AppError('Patient with this phone number already exists', 400);
    }

    // Calculate age from dateOfBirth if provided
    let calculatedAge = age;
    if (dateOfBirth && !age) {
      const birth = new Date(dateOfBirth);
      const today = new Date();
      calculatedAge = today.getFullYear() - birth.getFullYear();
      const monthDiff = today.getMonth() - birth.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
        calculatedAge--;
      }
    }

    const patient = await req.prisma.patient.create({
      data: {
        fullName,
        phone,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        age: calculatedAge,
        address,
        mainComplaint,
        medicalNotes,
        registeredBy: req.user.id
      }
    });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'CREATE_PATIENT',
        entity: 'Patient',
        entityId: patient.id,
        newData: JSON.stringify({ fullName, phone, patientId: patient.patientId }),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.status(201).json(patient);
  } catch (error) {
    next(error);
  }
});

// Get patient by ID
router.get('/:id', async (req, res, next) => {
  try {
    const patient = await req.prisma.patient.findUnique({
      where: { id: req.params.id },
      include: {
        visits: {
          include: {
            doctor: { include: { user: true } },
            reception: { include: { user: true } },
            services: { include: { service: true } },
            consumables: { include: { item: true } },
            payments: true
          },
          orderBy: { visitDate: 'desc' }
        },
        payments: { orderBy: { receivedAt: 'desc' } }
      }
    });

    if (!patient) {
      throw new AppError('Patient not found', 404);
    }

    // Check doctor access
    if (req.user.role === 'DOCTOR') {
      const doctor = req.user.doctor;
      const hasAccess = patient.visits.some(v => v.doctorId === doctor.id);
      if (!hasAccess) {
        throw new AppError('Access denied', 403);
      }
    }

    // Calculate totals
    const totalPaid = patient.payments.reduce((sum, p) => sum + p.amount, 0);
    const totalCharges = patient.visits.reduce((sum, v) => sum + v.totalAmount, 0);
    const outstandingBalance = totalCharges - totalPaid;

    res.json({
      ...patient,
      totalPaid,
      totalCharges,
      outstandingBalance
    });
  } catch (error) {
    next(error);
  }
});

// Update patient (ADMIN, RECEPTION)
router.put('/:id', requireRole('ADMIN', 'RECEPTION'), [
  body('fullName').optional().notEmpty().trim(),
  body('phone').optional().notEmpty(),
  body('dateOfBirth').optional({ values: 'falsy' }).isISO8601(),
  body('age').optional({ values: 'falsy' }).isInt({ min: 0, max: 150 }),
  body('address').optional().isString(),
  body('mainComplaint').optional().isString(),
  body('medicalNotes').optional().isString(),
  validate
], async (req, res, next) => {
  try {
    const { fullName, phone, dateOfBirth, age, address, mainComplaint, medicalNotes } = req.body;
    const patientId = req.params.id;

    const patient = await req.prisma.patient.findUnique({ where: { id: patientId } });
    if (!patient) {
      throw new AppError('Patient not found', 404);
    }

    // Check phone uniqueness if changed
    if (phone && phone !== patient.phone) {
      const existing = await req.prisma.patient.findFirst({
        where: { phone, NOT: { id: patientId } }
      });
      if (existing) {
        throw new AppError('Phone number already in use', 400);
      }
    }

    let calculatedAge = age;
    if (dateOfBirth && !age) {
      const birth = new Date(dateOfBirth);
      const today = new Date();
      calculatedAge = today.getFullYear() - birth.getFullYear();
      const monthDiff = today.getMonth() - birth.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
        calculatedAge--;
      }
    }

    const updated = await req.prisma.patient.update({
      where: { id: patientId },
      data: {
        fullName,
        phone,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        age: calculatedAge,
        address,
        mainComplaint,
        medicalNotes
      }
    });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'UPDATE_PATIENT',
        entity: 'Patient',
        entityId: patientId,
        oldData: JSON.stringify({ fullName: patient.fullName, phone: patient.phone }),
        newData: JSON.stringify({ fullName, phone }),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// Delete patient (ADMIN only - soft delete)
router.delete('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    // In a real system, we'd soft delete or archive
    // For now, we'll just return an error since patients have visit history
    throw new AppError('Cannot delete patient with visit history. Archive instead.', 400);
  } catch (error) {
    next(error);
  }
});

module.exports = router;