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

// Get all visits with pagination and filters
router.get('/', [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('status').optional().isIn(['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
  query('doctorId').optional().isString(),
  query('patientId').optional().isString(),
  query('search').optional().isString(),
  query('dateFrom').optional({ values: 'falsy' }).isISO8601(),
  query('dateTo').optional({ values: 'falsy' }).isISO8601(),
  validate
], async (req, res, next) => {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 20;
    const skip = (page - 1) * limit;

    const where = {};

    // Doctor can only see their own visits
    if (req.user.role === 'DOCTOR') {
      const doctor = req.user.doctor;
      if (!doctor) {
        throw new AppError('Doctor profile not found', 403);
      }
      where.doctorId = doctor.id;
    } else if (req.query.doctorId) {
      where.doctorId = req.query.doctorId;
    }

    if (req.query.status) where.status = req.query.status;
    if (req.query.patientId) where.patientId = req.query.patientId;
    if (req.query.search) {
      where.patient = {
        OR: [
          { fullName: { contains: req.query.search } },
          { patientId: { contains: req.query.search } },
        ],
      };
    }
    if (req.query.dateFrom || req.query.dateTo) {
      where.visitDate = {};
      if (req.query.dateFrom) where.visitDate.gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) where.visitDate.lte = new Date(req.query.dateTo);
    }

    const [visits, total] = await Promise.all([
      req.prisma.visit.findMany({
        where,
        include: {
          patient: { select: { id: true, patientId: true, fullName: true, phone: true } },
          doctor: { include: { user: { select: { fullName: true } } } },
          reception: { include: { user: { select: { fullName: true } } } },
          services: { include: { service: true } },
          consumables: { include: { item: true } },
          payments: true
        },
        orderBy: { visitDate: 'desc' },
        skip,
        take: limit
      }),
      req.prisma.visit.count({ where })
    ]);

    res.json({
      visits,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    next(error);
  }
});

// Create visit (ADMIN, RECEPTION)
router.post('/', requireRole('ADMIN', 'RECEPTION'), [
  body('patientId').notEmpty(),
  body('doctorId').notEmpty(),
  body('complaint').optional().isString(),
  body('visitDate').isISO8601(),
  body('services').isArray({ min: 1 }),
  body('services.*.serviceId').notEmpty(),
  body('services.*.quantity').isInt({ min: 1 }),
  body('discount').optional().isFloat({ min: 0 }),
  validate
], async (req, res, next) => {
  try {
    const { patientId, doctorId, complaint = '', visitDate, services, discount = 0 } = req.body;

    // Verify patient exists
    const patient = await req.prisma.patient.findUnique({ where: { id: patientId } });
    if (!patient) {
      throw new AppError('Patient not found', 404);
    }

    // Verify doctor exists
    const doctor = await req.prisma.doctor.findUnique({
      where: { id: doctorId },
      include: { user: true }
    });
    if (!doctor) {
      throw new AppError('Doctor not found', 404);
    }

    // Verify services and calculate totals
    let totalAmount = 0;
    const visitServices = [];

    for (const svc of services) {
      const service = await req.prisma.service.findUnique({ where: { id: svc.serviceId } });
      if (!service || !service.isActive) {
        throw new AppError(`Service ${svc.serviceId} not found or inactive`, 400);
      }
      const unitPrice = service.price;
      const totalPrice = unitPrice * svc.quantity;
      totalAmount += totalPrice;
      visitServices.push({
        serviceId: service.id,
        quantity: svc.quantity,
        unitPrice,
        totalPrice
      });
    }

    // Apply discount
    const finalAmount = totalAmount - discount;
    if (finalAmount < 0) {
      throw new AppError('Discount cannot exceed total amount', 400);
    }

    // Get reception profile
    const reception = await req.prisma.reception.findUnique({ where: { userId: req.user.id } });
    if (!reception && req.user.role !== 'ADMIN') {
      throw new AppError('Reception profile not found', 403);
    }

    const visit = await req.prisma.$transaction(async (tx) => {
      const newVisit = await tx.visit.create({
        data: {
          patient: { connect: { id: patientId } },
          doctor: { connect: { id: doctorId } },
          reception: reception ? { connect: { id: reception.id } } : undefined,
          complaint,
          visitDate: new Date(visitDate),
          status: 'PENDING',
          discount,
          totalAmount: finalAmount,
          paidAmount: 0,
          remainingBalance: finalAmount,
          commissionRate: doctor.commissionRate,
          services: {
            create: visitServices
          }
        },
        include: {
          patient: true,
          doctor: { include: { user: true } },
          reception: { include: { user: true } },
          services: { include: { service: true } }
        }
      });

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          action: 'CREATE_VISIT',
          entity: 'Visit',
          entityId: newVisit.id,
          newData: JSON.stringify({ visitId: newVisit.visitId, patientId, doctorId, totalAmount: finalAmount }),
          ipAddress: req.ip,
          userAgent: req.get('User-Agent')
        }
      });

      await tx.notification.create({
        data: {
          userId: doctor.userId,
          type: 'VISIT_ASSIGNED',
          title: 'New visit assigned',
          titleAr: 'موعد جديد',
          message: `New visit for ${patient.fullName} (${patient.phone})`,
          messageAr: `موعد جديد لمريض ${patient.fullName}`,
          entity: 'Visit',
          entityId: newVisit.id
        }
      });

      return newVisit;
    });

    res.status(201).json(visit);
  } catch (error) {
    next(error);
  }
});

// Get visit by ID
router.get('/:id', async (req, res, next) => {
  try {
    const visit = await req.prisma.visit.findUnique({
      where: { id: req.params.id },
      include: {
        patient: true,
        doctor: { include: { user: true } },
        reception: { include: { user: true } },
        services: { include: { service: true } },
        consumables: { include: { item: true } },
        payments: true
      }
    });

    if (!visit) {
      throw new AppError('Visit not found', 404);
    }

    // Check doctor access
    if (req.user.role === 'DOCTOR') {
      const doctor = req.user.doctor;
      if (visit.doctorId !== doctor.id) {
        throw new AppError('Access denied', 403);
      }
    }

    res.json(visit);
  } catch (error) {
    next(error);
  }
});

// Update visit status (ADMIN, RECEPTION, DOCTOR for their visits)
router.put('/:id/status', [
  body('status').isIn(['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
  validate
], async (req, res, next) => {
  try {
    const { status } = req.body;
    const visitId = req.params.id;

    const visit = await req.prisma.visit.findUnique({
      where: { id: visitId },
      include: { doctor: true }
    });

    if (!visit) {
      throw new AppError('Visit not found', 404);
    }

    // Check permissions
    if (req.user.role === 'DOCTOR') {
      const doctor = req.user.doctor;
      if (visit.doctorId !== doctor.id) {
        throw new AppError('Access denied', 403);
      }
      // Doctors can only move to IN_PROGRESS or COMPLETED
      if (!['IN_PROGRESS', 'COMPLETED'].includes(status)) {
        throw new AppError('Invalid status transition', 400);
      }
    }

    // If completing, calculate commission and consumable costs
    let updateData = { status };
    if (status === 'COMPLETED' && visit.status !== 'COMPLETED') {
      // Calculate consumable costs
      const consumables = await req.prisma.visitConsumable.findMany({
        where: { visitId },
        include: { item: true }
      });
      const consumableCost = consumables.reduce((sum, c) => sum + c.totalCost, 0);

      // Calculate net profit and commission
      const netProfit = visit.totalAmount - consumableCost;
      const commissionAmount = (netProfit * visit.commissionRate) / 100;

      updateData.consumableCost = consumableCost;
      updateData.netProfit = netProfit;
      updateData.commissionAmount = commissionAmount;

      // Create commission history record
      await req.prisma.doctorCommissionHistory.create({
        data: {
          doctorId: visit.doctorId,
          visitId: visit.id,
          commissionRate: visit.commissionRate,
          revenue: visit.totalAmount,
          consumableCost,
          discount: visit.discount,
          netProfit,
          commissionAmount
        }
      });
    }

    const updated = await req.prisma.visit.update({
      where: { id: visitId },
      data: updateData,
      include: {
        patient: true,
        doctor: { include: { user: true } },
        services: { include: { service: true } }
      }
    });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'UPDATE_VISIT_STATUS',
        entity: 'Visit',
        entityId: visitId,
        oldData: JSON.stringify({ status: visit.status }),
        newData: JSON.stringify({ status }),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    // Notify doctor when status changes (unless the doctor made the change themselves)
    const doctorUserId = visit.doctor?.userId;
    if (doctorUserId && doctorUserId !== req.user.id) {
      await req.prisma.notification.create({
        data: {
          userId: doctorUserId,
          type: 'VISIT_STATUS',
          title: 'Visit status updated',
          titleAr: 'تحديث حالة الموعد',
          message: `Visit ${visit.visitId} is now ${status}`,
          messageAr: `حالة الموعد ${visit.visitId} أصبحت ${status}`,
          entity: 'Visit',
          entityId: visitId
        }
      });
    }

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// Update clinical notes (DOCTOR for their visits, ADMIN)
router.put('/:id/clinical', requireRole('ADMIN', 'DOCTOR'), [
  body('clinicalNotes').optional().isString(),
  validate
], async (req, res, next) => {
  try {
    const { clinicalNotes } = req.body;
    const visitId = req.params.id;

    const visit = await req.prisma.visit.findUnique({ where: { id: visitId } });
    if (!visit) {
      throw new AppError('Visit not found', 404);
    }

    // Check doctor ownership
    if (req.user.role === 'DOCTOR') {
      const doctor = req.user.doctor;
      if (visit.doctorId !== doctor.id) {
        throw new AppError('Access denied', 403);
      }
    }

    const updated = await req.prisma.visit.update({
      where: { id: visitId },
      data: { clinicalNotes },
      include: {
        patient: true,
        doctor: { include: { user: true } },
        services: { include: { service: true } }
      }
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// Add consumables to visit (ADMIN, RECEPTION, DOCTOR for their visits)
router.post('/:id/consumables', [
  body('items').isArray({ min: 1 }),
  body('items.*.itemId').notEmpty(),
  body('items.*.quantity').isInt({ min: 1 }),
  validate
], async (req, res, next) => {
  try {
    const { items } = req.body;
    const visitId = req.params.id;

    const visit = await req.prisma.visit.findUnique({
      where: { id: visitId },
      include: { doctor: true }
    });

    if (!visit) {
      throw new AppError('Visit not found', 404);
    }

    // Check permissions
    if (req.user.role === 'DOCTOR') {
      const doctor = req.user.doctor;
      if (visit.doctorId !== doctor.id) {
        throw new AppError('Access denied', 403);
      }
    }

    const result = await req.prisma.$transaction(async (tx) => {
      const createdConsumables = [];

      for (const item of items) {
        const inventoryItem = await tx.inventoryItem.findUnique({
          where: { id: item.itemId }
        });

        if (!inventoryItem) {
          throw new AppError(`Inventory item ${item.itemId} not found`, 404);
        }

        if (inventoryItem.quantity < item.quantity) {
          throw new AppError(`Insufficient stock for ${inventoryItem.name}`, 400);
        }

        const totalCost = inventoryItem.unitCost * item.quantity;

        // Create visit consumable
        const consumable = await tx.visitConsumable.create({
          data: {
            visitId,
            itemId: item.itemId,
            quantity: item.quantity,
            unitCost: inventoryItem.unitCost,
            totalCost,
            recordedBy: req.user.id
          },
          include: { item: true }
        });

        // Update inventory
        await tx.inventoryItem.update({
          where: { id: item.itemId },
          data: { quantity: { decrement: item.quantity } }
        });

        // Create inventory movement
        await tx.inventoryMovement.create({
          data: {
            itemId: item.itemId,
            type: 'CONSUMPTION',
            quantity: -item.quantity,
            unitCost: inventoryItem.unitCost,
            totalCost,
            reference: 'Visit',
            referenceId: visitId,
            notes: `Consumed in visit ${visit.visitId}`,
            performedBy: req.user.id
          }
        });

        createdConsumables.push(consumable);
      }

      return createdConsumables;
    });

    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

// Record payment for visit
router.post('/:id/payments', requireRole('ADMIN', 'RECEPTION'), [
  body('amount').isFloat({ min: 0.01 }),
  body('method').notEmpty(),
  body('notes').optional().isString(),
  validate
], async (req, res, next) => {
  try {
    const { amount, method, notes } = req.body;
    const visitId = req.params.id;

    const visit = await req.prisma.visit.findUnique({
      where: { id: visitId },
      include: { patient: true }
    });

    if (!visit) {
      throw new AppError('Visit not found', 404);
    }

    if (amount > visit.remainingBalance) {
      throw new AppError('Payment amount exceeds remaining balance', 400);
    }

    const result = await req.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          patientId: visit.patientId,
          visitId,
          amount,
          method,
          status: amount >= visit.remainingBalance ? 'PAID' : 'PARTIAL',
          notes,
          receivedBy: req.user.id
        }
      });

      const newPaidAmount = visit.paidAmount + amount;
      const newRemaining = visit.totalAmount - newPaidAmount;

      await tx.visit.update({
        where: { id: visitId },
        data: {
          paidAmount: newPaidAmount,
          remainingBalance: newRemaining
        }
      });

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          action: 'RECORD_PAYMENT',
          entity: 'Payment',
          entityId: payment.id,
          newData: JSON.stringify({ amount, method, visitId: visit.visitId }),
          ipAddress: req.ip,
          userAgent: req.get('User-Agent')
        }
      });

      return payment;
    });

    if (visit.receptionId) {
      const receptionRecord = await req.prisma.reception.findUnique({
        where: { id: visit.receptionId }
      });
      if (receptionRecord?.userId) {
        await req.prisma.notification.create({
          data: {
            userId: receptionRecord.userId,
            type: 'PAYMENT_RECEIVED',
            title: 'Payment received',
            titleAr: 'تم استلام دفعة',
            message: `Payment of ${amount} received for visit ${visit.visitId}`,
            messageAr: `تم استلام دفعة قدرها ${amount} للموعد ${visit.visitId}`,
            entity: 'Visit',
            entityId: visit.id
          }
        }).catch(() => {});
      }
    }

    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

module.exports = router;