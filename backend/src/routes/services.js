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

// Get all services (all roles can view)
router.get('/', [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('isActive').optional().isBoolean(),
  query('search').optional().isString(),
  validate
], async (req, res, next) => {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 50;
    const skip = (page - 1) * limit;

    const where = {};
    if (req.query.isActive !== undefined) where.isActive = req.query.isActive === 'true';
    if (req.query.search) {
      where.OR = [
        { name: { contains: req.query.search, mode: 'insensitive' } },
        { nameAr: { contains: req.query.search, mode: 'insensitive' } }
      ];
    }

    const [services, total] = await Promise.all([
      req.prisma.service.findMany({
        where,
        orderBy: { name: 'asc' },
        skip,
        take: limit
      }),
      req.prisma.service.count({ where })
    ]);

    res.json({
      services,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    next(error);
  }
});

// Create service (ADMIN only)
router.post('/', requireRole('ADMIN'), [
  body('name').notEmpty().trim(),
  body('nameAr').optional().isString(),
  body('description').optional().isString(),
  body('descriptionAr').optional().isString(),
  body('price').isFloat({ min: 0 }),
  validate
], async (req, res, next) => {
  try {
    const { name, nameAr, description, descriptionAr, price } = req.body;

    const service = await req.prisma.service.create({
      data: { name, nameAr, description, descriptionAr, price }
    });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'CREATE_SERVICE',
        entity: 'Service',
        entityId: service.id,
        newData: JSON.stringify({ name, price }),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.status(201).json(service);
  } catch (error) {
    next(error);
  }
});

// Get service by ID
router.get('/:id', async (req, res, next) => {
  try {
    const service = await req.prisma.service.findUnique({
      where: { id: req.params.id }
    });

    if (!service) {
      throw new AppError('Service not found', 404);
    }

    res.json(service);
  } catch (error) {
    next(error);
  }
});

// Update service (ADMIN only)
router.put('/:id', requireRole('ADMIN'), [
  body('name').optional().notEmpty().trim(),
  body('nameAr').optional().isString(),
  body('description').optional().isString(),
  body('descriptionAr').optional().isString(),
  body('price').optional().isFloat({ min: 0 }),
  body('isActive').optional().isBoolean(),
  validate
], async (req, res, next) => {
  try {
    const { name, nameAr, description, descriptionAr, price, isActive } = req.body;

    const service = await req.prisma.service.findUnique({ where: { id: req.params.id } });
    if (!service) {
      throw new AppError('Service not found', 404);
    }

    const updated = await req.prisma.service.update({
      where: { id: req.params.id },
      data: { name, nameAr, description, descriptionAr, price, isActive }
    });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'UPDATE_SERVICE',
        entity: 'Service',
        entityId: service.id,
        oldData: JSON.stringify({ name: service.name, price: service.price, isActive: service.isActive }),
        newData: JSON.stringify({ name, price, isActive }),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// Delete service (ADMIN only - deactivate instead if used)
router.delete('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const service = await req.prisma.service.findUnique({
      where: { id: req.params.id },
      include: {
        _count: { select: { visitServices: true } }
      }
    });

    if (!service) {
      throw new AppError('Service not found', 404);
    }

    if (service._count.visitServices > 0) {
      // Deactivate instead of delete
      await req.prisma.service.update({
        where: { id: req.params.id },
        data: { isActive: false }
      });

      await req.prisma.auditLog.create({
        data: {
          userId: req.user.id,
          action: 'DEACTIVATE_SERVICE',
          entity: 'Service',
          entityId: service.id,
          ipAddress: req.ip,
          userAgent: req.get('User-Agent')
        }
      });

      return res.json({ message: 'Service deactivated (has historical visits)' });
    }

    await req.prisma.service.delete({ where: { id: req.params.id } });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'DELETE_SERVICE',
        entity: 'Service',
        entityId: req.params.id,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.json({ message: 'Service deleted successfully' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;