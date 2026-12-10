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

// Get all doctors' commission rates (ADMIN only)
router.get('/rates', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const doctors = await req.prisma.doctor.findMany({
      where: { isActive: true },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        _count: { select: { commissionHistory: true } }
      },
      orderBy: { user: { fullName: 'asc' } }
    });

    res.json(doctors);
  } catch (error) {
    next(error);
  }
});

// Update doctor commission rate (ADMIN only)
router.put('/rates/:doctorId', requireRole('ADMIN'), [
  body('commissionRate').isFloat({ min: 0, max: 100 }),
  validate
], async (req, res, next) => {
  try {
    const { commissionRate } = req.body;

    const doctor = await req.prisma.doctor.findUnique({
      where: { id: req.params.doctorId },
      include: { user: true }
    });

    if (!doctor) {
      throw new AppError('Doctor not found', 404);
    }

    const oldRate = doctor.commissionRate;

    await req.prisma.doctor.update({
      where: { id: req.params.doctorId },
      data: { commissionRate }
    });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'UPDATE_COMMISSION_RATE',
        entity: 'Doctor',
        entityId: doctor.id,
        oldData: { commissionRate: oldRate },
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

// Get commission history for a doctor
router.get('/history/:doctorId', [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('dateFrom').optional({ values: 'falsy' }).isISO8601(),
  query('dateTo').optional({ values: 'falsy' }).isISO8601(),
  validate
], async (req, res, next) => {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 20;
    const skip = (page - 1) * limit;

    // Check permissions
    if (req.user.role === 'DOCTOR') {
      const doctor = req.user.doctor;
      if (doctor.id !== req.params.doctorId) {
        throw new AppError('Access denied', 403);
      }
    } else if (req.user.role !== 'ADMIN') {
      throw new AppError('Access denied', 403);
    }

    const where = { doctorId: req.params.doctorId };
    if (req.query.dateFrom || req.query.dateTo) {
      where.calculatedAt = {};
      if (req.query.dateFrom) where.calculatedAt.gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) where.calculatedAt.lte = new Date(req.query.dateTo);
    }

    const [history, total] = await Promise.all([
      req.prisma.doctorCommissionHistory.findMany({
        where,
        include: {
          visit: {
            include: {
              patient: { select: { fullName: true, patientId: true } }
            }
          }
        },
        orderBy: { calculatedAt: 'desc' },
        skip,
        take: limit
      }),
      req.prisma.doctorCommissionHistory.count({ where })
    ]);

    // Calculate totals
    const totalCommission = history.reduce((sum, h) => sum + h.commissionAmount, 0);
    const totalRevenue = history.reduce((sum, h) => sum + h.revenue, 0);
    const totalCosts = history.reduce((sum, h) => sum + h.consumableCost, 0);

    res.json({
      history,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      summary: { totalCommission, totalRevenue, totalCosts }
    });
  } catch (error) {
    next(error);
  }
});

// Get commission transactions (payments/adjustments)
router.get('/transactions/:doctorId', [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  validate
], async (req, res, next) => {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 20;
    const skip = (page - 1) * limit;

    // Check permissions
    if (req.user.role === 'DOCTOR') {
      const doctor = req.user.doctor;
      if (doctor.id !== req.params.doctorId) {
        throw new AppError('Access denied', 403);
      }
    } else if (req.user.role !== 'ADMIN') {
      throw new AppError('Access denied', 403);
    }

    const [transactions, total] = await Promise.all([
      req.prisma.doctorCommissionTransaction.findMany({
        where: { doctorId: req.params.doctorId },
        orderBy: { processedAt: 'desc' },
        skip,
        take: limit
      }),
      req.prisma.doctorCommissionTransaction.count({ where: { doctorId: req.params.doctorId } })
    ]);

    const totalPaid = transactions
      .filter(t => t.type === 'PAYMENT')
      .reduce((sum, t) => sum + t.amount, 0);
    const totalAdjustments = transactions
      .filter(t => t.type === 'ADJUSTMENT')
      .reduce((sum, t) => sum + t.amount, 0);

    res.json({
      transactions,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      summary: { totalPaid, totalAdjustments }
    });
  } catch (error) {
    next(error);
  }
});

// Record commission payment (ADMIN only)
router.post('/payments', requireRole('ADMIN'), [
  body('doctorId').notEmpty(),
  body('amount').isFloat({ min: 0.01 }),
  body('notes').optional().isString(),
  validate
], async (req, res, next) => {
  try {
    const { doctorId, amount, notes } = req.body;

    const doctor = await req.prisma.doctor.findUnique({ where: { id: doctorId } });
    if (!doctor) {
      throw new AppError('Doctor not found', 404);
    }

    // Calculate unpaid balance
    const totalEarned = await req.prisma.doctorCommissionHistory.aggregate({
      where: { doctorId },
      _sum: { commissionAmount: true }
    });

    const totalPaid = await req.prisma.doctorCommissionTransaction.aggregate({
      where: { doctorId, type: 'PAYMENT' },
      _sum: { amount: true }
    });

    const unpaidBalance = (totalEarned._sum.commissionAmount || 0) - (totalPaid._sum.amount || 0);

    if (amount > unpaidBalance) {
      throw new AppError(`Payment exceeds unpaid balance of ${unpaidBalance}`, 400);
    }

    const transaction = await req.prisma.$transaction(async (tx) => {
      const newTransaction = await tx.doctorCommissionTransaction.create({
        data: {
          doctorId,
          amount,
          type: 'PAYMENT',
          notes,
          processedBy: req.user.id
        }
      });

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          action: 'COMMISSION_PAYMENT',
          entity: 'DoctorCommissionTransaction',
          entityId: newTransaction.id,
          newData: JSON.stringify({ doctorId, amount }),
          ipAddress: req.ip,
          userAgent: req.get('User-Agent')
        }
      });

      return newTransaction;
    });

    res.status(201).json(transaction);
  } catch (error) {
    next(error);
  }
});

// Get doctor commission summary (for dashboard/reports)
router.get('/summary/:doctorId', async (req, res, next) => {
  try {
    // Check permissions
    if (req.user.role === 'DOCTOR') {
      const doctor = req.user.doctor;
      if (doctor.id !== req.params.doctorId) {
        throw new AppError('Access denied', 403);
      }
    } else if (req.user.role !== 'ADMIN') {
      throw new AppError('Access denied', 403);
    }

    const doctor = await req.prisma.doctor.findUnique({
      where: { id: req.params.doctorId },
      include: { user: { select: { fullName: true } } }
    });

    if (!doctor) {
      throw new AppError('Doctor not found', 404);
    }

    // Get commission history with optional date filters
    const where = { doctorId: req.params.doctorId };
    if (req.query.dateFrom || req.query.dateTo) {
      where.calculatedAt = {};
      if (req.query.dateFrom) where.calculatedAt.gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) where.calculatedAt.lte = new Date(req.query.dateTo);
    }

    const history = await req.prisma.doctorCommissionHistory.findMany({ where });

    const totalRevenue = history.reduce((sum, h) => sum + h.revenue, 0);
    const totalCosts = history.reduce((sum, h) => sum + h.consumableCost, 0);
    const totalDiscounts = history.reduce((sum, h) => sum + h.discount, 0);
    const netProfit = history.reduce((sum, h) => sum + h.netProfit, 0);
    const totalCommission = history.reduce((sum, h) => sum + h.commissionAmount, 0);
    const completedVisits = history.length;

    const totalPaid = await req.prisma.doctorCommissionTransaction.aggregate({
      where: { doctorId: req.params.doctorId, type: 'PAYMENT' },
      _sum: { amount: true }
    });

    const commissionPaid = totalPaid._sum.amount || 0;
    const remainingBalance = totalCommission - commissionPaid;

    // Get assigned patients count
    const assignedPatients = await req.prisma.visit.groupBy({
      by: ['patientId'],
      where: { doctorId: req.params.doctorId, status: 'COMPLETED' }
    });

    res.json({
      doctor: {
        id: doctor.id,
        name: doctor.user.fullName,
        commissionRate: doctor.commissionRate
      },
      summary: {
        totalAssignedPatients: assignedPatients.length,
        totalCompletedVisits: completedVisits,
        totalServiceRevenue: totalRevenue,
        totalConsumableCosts: totalCosts,
        totalDiscounts,
        netEligibleProfit: netProfit,
        commissionPercentage: doctor.commissionRate,
        totalCommissionEarned: totalCommission,
        commissionPaid,
        remainingCommissionBalance: remainingBalance
      }
    });
  } catch (error) {
    next(error);
  }
});

// Get commission summary for all doctors (ADMIN) or current doctor (DOCTOR)
router.get('/summary', async (req, res, next) => {
  try {
    let where = {};

    if (req.user.role === 'DOCTOR') {
      if (!req.user.doctor) throw new AppError('Doctor profile not found', 404);
      where.doctorId = req.user.doctor.id;
    } else if (req.user.role === 'ADMIN') {
      // Admin can filter by doctor
      if (req.query.doctorId) {
        where.doctorId = req.query.doctorId;
      }
    } else {
      throw new AppError('Access denied', 403);
    }

    // Build date filter
    if (req.query.dateFrom || req.query.dateTo) {
      where.calculatedAt = {};
      if (req.query.dateFrom) where.calculatedAt.gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) where.calculatedAt.lte = new Date(req.query.dateTo);
    }

    const history = await req.prisma.doctorCommissionHistory.findMany({ where });

    const totalRevenue = history.reduce((sum, h) => sum + h.revenue, 0);
    const totalCosts = history.reduce((sum, h) => sum + h.consumableCost, 0);
    const totalDiscounts = history.reduce((sum, h) => sum + h.discount, 0);
    const netProfit = history.reduce((sum, h) => sum + h.netProfit, 0);
    const totalCommission = history.reduce((sum, h) => sum + h.commissionAmount, 0);
    const completedVisits = history.length;

    const totalPaid = await req.prisma.doctorCommissionTransaction.aggregate({
      where: { ...where, type: 'PAYMENT' },
      _sum: { amount: true }
    });

    const commissionPaid = totalPaid._sum.amount || 0;
    const remainingBalance = totalCommission - commissionPaid;

    // Get assigned patients count
    const assignedPatients = await req.prisma.visit.groupBy({
      by: ['patientId'],
      where: { doctorId: where.doctorId, status: 'COMPLETED' }
    });

    res.json({
      totalCommissions: totalCommission,
      paidCommissions: commissionPaid,
      pendingCommissions: remainingBalance,
      totalVisits: completedVisits,
      totalRevenue,
      totalCosts,
      totalDiscounts,
      netProfit
    });
  } catch (error) {
    next(error);
  }
});

// Get doctor performance comparison (ADMIN only)
router.get('/doctor-performance', async (req, res, next) => {
  try {
    if (req.user.role !== 'ADMIN') {
      throw new AppError('Access denied', 403);
    }

    // Build date filter
    let dateFilter = {};
    if (req.query.dateFrom || req.query.dateTo) {
      if (req.query.dateFrom) dateFilter.gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) dateFilter.lte = new Date(req.query.dateTo);
    }

    const doctors = await req.prisma.doctor.findMany({
      where: { isActive: true },
      include: {
        user: { select: { fullName: true } },
        commissionHistory: {
          where: dateFilter,
          include: { visit: { include: { patient: { select: { fullName: true } } } } }
        }
      }
    });

    const performance = doctors.map(doctor => {
      const history = doctor.commissionHistory;
      const totalRevenue = history.reduce((sum, h) => sum + h.revenue, 0);
      const totalCosts = history.reduce((sum, h) => sum + h.consumableCost, 0);
      const totalCommission = history.reduce((sum, h) => sum + h.commissionAmount, 0);
      const netProfit = history.reduce((sum, h) => sum + h.netProfit, 0);
      const paidCommission = history.reduce((sum, h) => {
        // This is a simplification - in reality we'd query transactions
        return sum;
      }, 0);

      return {
        doctorId: doctor.id,
        doctorName: doctor.user.fullName,
        commissionRate: doctor.commissionRate,
        totalVisits: history.length,
        totalRevenue,
        totalCosts,
        netProfit,
        totalCommission,
        paidCommission,
        pendingCommission: totalCommission - paidCommission,
        avgCommissionRate: history.length > 0 ? history.reduce((s, h) => s + h.commissionRate, 0) / history.length : 0
      };
    });

    res.json(performance.sort((a, b) => b.totalRevenue - a.totalRevenue));
  } catch (error) {
    next(error);
  }
});

// Get commission transactions with filters (ADMIN for all, DOCTOR for own)
router.get('/transactions', [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('doctorId').optional().isString(),
  query('status').optional().isIn(['PENDING', 'PAID', 'PARTIAL']),
  query('dateFrom').optional({ values: 'falsy' }).isISO8601(),
  query('dateTo').optional({ values: 'falsy' }).isISO8601(),
  validate
], async (req, res, next) => {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 20;
    const skip = (page - 1) * limit;

    let where = {};

    if (req.user.role === 'DOCTOR') {
      if (!req.user.doctor) throw new AppError('Doctor profile not found', 404);
      where.doctorId = req.user.doctor.id;
    } else if (req.user.role === 'ADMIN') {
      if (req.query.doctorId) where.doctorId = req.query.doctorId;
    } else {
      throw new AppError('Access denied', 403);
    }

    // Add date filter
    if (req.query.dateFrom || req.query.dateTo) {
      where.calculatedAt = {};
      if (req.query.dateFrom) where.calculatedAt.gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) where.calculatedAt.lte = new Date(req.query.dateTo);
    }

    const history = await req.prisma.doctorCommissionHistory.findMany({
      where,
      include: {
        visit: {
          include: {
            patient: { select: { fullName: true, patientId: true } },
            doctor: { include: { user: { select: { fullName: true } } } }
          }
        }
      },
      orderBy: { calculatedAt: 'desc' },
      skip,
      take: limit
    });

    const total = await req.prisma.doctorCommissionHistory.count({ where });

    // Get payment info for each history item
    const transactions = await req.prisma.doctorCommissionTransaction.findMany({
      where: { doctorId: { in: history.map(h => h.doctorId) } }
    });

    // Calculate payment status for each
    const transactionsWithStatus = history.map(h => {
      const payments = transactions
        .filter(t => t.doctorId === h.doctorId && t.type === 'PAYMENT')
        .reduce((sum, t) => sum + t.amount, 0);

      let status = 'PENDING';
      if (payments >= h.commissionAmount) status = 'PAID';
      else if (payments > 0) status = 'PARTIAL';

      return {
        ...h,
        paidAmount: payments,
        pendingAmount: h.commissionAmount - payments,
        status
      };
    });

    res.json({
      transactions: transactionsWithStatus,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    next(error);
  }
});

// Get commission payments (ADMIN only)
router.get('/payments', requireRole('ADMIN'), [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('doctorId').optional().isString(),
  validate
], async (req, res, next) => {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 20;
    const skip = (page - 1) * limit;

    const where = { type: 'PAYMENT' };
    if (req.query.doctorId) where.doctorId = req.query.doctorId;

    const [payments, total] = await Promise.all([
      req.prisma.doctorCommissionTransaction.findMany({
        where,
        include: {
          doctor: { include: { user: { select: { fullName: true } } } }
        },
        orderBy: { processedAt: 'desc' },
        skip,
        take: limit
      }),
      req.prisma.doctorCommissionTransaction.count({ where })
    ]);

    res.json({
      payments,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;