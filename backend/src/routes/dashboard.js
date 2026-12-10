const express = require('express');
const { query, validationResult } = require('express-validator');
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

// Admin dashboard
router.get('/admin', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const selectedDate = req.query.date ? new Date(req.query.date) : new Date();
    selectedDate.setHours(0, 0, 0, 0);
    const nextDay = new Date(selectedDate);
    nextDay.setDate(nextDay.getDate() + 1);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [
      totalPatients,
      todaysVisits,
      todaysVisitsCount,
      todaysPaidAmount,
      visitStatusBreakdown,
      totalRevenue,
      outstandingBalances,
      totalExpenses,
      netProfit,
      doctorPerformance,
      inventoryAlerts,
      recentActivities
    ] = await Promise.all([
      req.prisma.patient.count(),
      req.prisma.visit.count({
        where: { visitDate: { gte: today, lt: tomorrow } }
      }),
      req.prisma.visit.count({
        where: { visitDate: { gte: selectedDate, lt: nextDay } }
      }),
      req.prisma.payment.aggregate({
        where: {
          status: 'PAID',
          receivedAt: { gte: selectedDate, lt: nextDay }
        },
        _sum: { amount: true }
      }),
      req.prisma.visit.groupBy({
        by: ['status'],
        where: { visitDate: { gte: selectedDate, lt: nextDay } },
        _count: { status: true }
      }),
      req.prisma.visit.aggregate({
        where: { status: 'COMPLETED' },
        _sum: { totalAmount: true }
      }),
      req.prisma.visit.aggregate({
        where: { status: { in: ['COMPLETED', 'IN_PROGRESS'] } },
        _sum: { remainingBalance: true }
      }),
      req.prisma.expense.aggregate({ _sum: { amount: true } }),
      req.prisma.$queryRaw`
        SELECT
          COALESCE(SUM(v."totalAmount"), 0) as revenue,
          COALESCE(SUM(v."consumableCost"), 0) as consumable_costs,
          COALESCE(SUM(v."commissionAmount"), 0) as commissions,
          COALESCE(SUM(e.amount), 0) as expenses,
          COALESCE(SUM(im."totalCost"), 0) as inventory_purchases
        FROM "Visit" v
        LEFT JOIN "Expense" e ON 1=1
        LEFT JOIN "InventoryMovement" im ON im.type = 'PURCHASE'
        WHERE v.status = 'COMPLETED'
      `,
      req.prisma.doctor.findMany({
        where: { isActive: true },
        include: {
          user: { select: { fullName: true } },
          _count: { select: { visits: { where: { status: 'COMPLETED' } } } }
        },
        orderBy: { visits: { _count: 'desc' } },
        take: 5
      }),
      req.prisma.$queryRaw`
        SELECT * FROM "InventoryItem"
        WHERE "isActive" = true
        AND (
          "quantity" <= "minStockLevel"
          OR "expirationDate" <= ${new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()}::timestamp
        )
        LIMIT 10
      `,
      req.prisma.auditLog.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { fullName: true } } }
      })
    ]);

    const revenue = totalRevenue._sum.totalAmount || 0;
    const outstanding = outstandingBalances._sum.remainingBalance || 0;
    const expenses = totalExpenses._sum.amount || 0;

    // Calculate net profit from the raw query
    let profitData = { revenue: 0, consumable_costs: 0, commissions: 0, expenses: 0, inventory_purchases: 0 };
    if (netProfit && netProfit.length > 0) {
      profitData = netProfit[0];
    }
    const calculatedNetProfit = Number(profitData.revenue) - Number(profitData.consumable_costs) - Number(profitData.commissions) - Number(profitData.expenses) - Number(profitData.inventory_purchases);

    // Build visit status breakdown
    const statusMap = { PENDING: 0, NO_SHOW: 0, IN_PROGRESS: 0, COMPLETED: 0 };
    visitStatusBreakdown.forEach((row) => {
      statusMap[row.status] = row._count.status;
    });
    const totalStatusVisits = Object.values(statusMap).reduce((a, b) => a + b, 0);

    res.json({
      stats: {
        totalPatients,
        todaysVisits,
        todaysVisitsCount,
        todaysPaidAmount: todaysPaidAmount._sum.amount || 0,
        visitStatusBreakdown: {
          arrived: statusMap.PENDING,
          noShow: statusMap.NO_SHOW,
          inProgress: statusMap.IN_PROGRESS,
          completed: statusMap.COMPLETED,
          total: totalStatusVisits
        },
        totalRevenue: revenue,
        outstandingBalances: outstanding,
        totalExpenses: expenses,
        netProfit: calculatedNetProfit
      },
      doctorPerformance: doctorPerformance.map(d => ({
        id: d.id,
        name: d.user.fullName,
        completedVisits: d._count.visits,
        commissionRate: d.commissionRate
      })),
      inventoryAlerts: inventoryAlerts.map(item => ({
        id: item.id,
        name: item.name,
        sku: item.sku,
        quantity: item.quantity,
        minStockLevel: item.minStockLevel,
        expirationDate: item.expirationDate,
        alertType: item.quantity <= item.minStockLevel ? 'low_stock' : 'expiring'
      })),
      recentActivities: recentActivities.map(a => ({
        id: a.id,
        action: a.action,
        entity: a.entity,
        userName: a.user?.fullName || 'System',
        createdAt: a.createdAt
      }))
    });
  } catch (error) {
    next(error);
  }
});

// Reception dashboard
router.get('/reception', requireRole('ADMIN', 'RECEPTION'), async (req, res, next) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [
      todaysVisits,
      newPatientsToday,
      recentRegistrations,
      pendingPayments
    ] = await Promise.all([
      req.prisma.visit.findMany({
        where: { visitDate: { gte: today, lt: tomorrow } },
        include: {
          patient: { select: { id: true, patientId: true, fullName: true, phone: true } },
          doctor: { include: { user: { select: { fullName: true } } } },
        },
        orderBy: { visitDate: 'asc' }
      }),
      req.prisma.patient.count({
        where: { createdAt: { gte: today, lt: tomorrow } }
      }),
      req.prisma.patient.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: { id: true, patientId: true, fullName: true, phone: true, createdAt: true }
      }),
      req.prisma.visit.findMany({
        where: {
          status: { in: ['COMPLETED', 'IN_PROGRESS'] },
          remainingBalance: { gt: 0 }
        },
        include: {
          patient: { select: { id: true, patientId: true, fullName: true, phone: true } }
        },
        take: 10,
        orderBy: { visitDate: 'desc' }
      })
    ]);

    res.json({
      todaysVisits,
      newPatientsToday,
      recentRegistrations,
      pendingPayments
    });
  } catch (error) {
    next(error);
  }
});

// Doctor dashboard
router.get('/doctor', requireRole('DOCTOR'), async (req, res, next) => {
  try {
    const doctor = req.user.doctor;
    if (!doctor) {
      throw new AppError('Doctor profile not found', 403);
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [
      todaysVisits,
      completedCases,
      upcomingCases,
      financialSummary,
      recentActivity
    ] = await Promise.all([
      req.prisma.visit.findMany({
        where: {
          doctorId: doctor.id,
          visitDate: { gte: today, lt: tomorrow }
        },
        include: {
          patient: { select: { id: true, patientId: true, fullName: true, phone: true } }
        },
        orderBy: { visitDate: 'asc' }
      }),
      req.prisma.visit.count({
        where: { doctorId: doctor.id, status: 'COMPLETED' }
      }),
      req.prisma.visit.findMany({
        where: {
          doctorId: doctor.id,
          status: { in: ['PENDING', 'IN_PROGRESS'] },
          visitDate: { gte: today }
        },
        include: {
          patient: { select: { id: true, patientId: true, fullName: true, phone: true } }
        },
        orderBy: { visitDate: 'asc' },
        take: 10
      }),
      req.prisma.doctorCommissionHistory.findMany({
        where: { doctorId: doctor.id },
        orderBy: { calculatedAt: 'desc' }
      }),
      req.prisma.visit.findMany({
        where: { doctorId: doctor.id },
        include: {
          patient: { select: { fullName: true } }
        },
        orderBy: { visitDate: 'desc' },
        take: 5
      })
    ]);

    // Calculate financial summary
    const totalRevenue = financialSummary.reduce((sum, h) => sum + h.revenue, 0);
    const totalCosts = financialSummary.reduce((sum, h) => sum + h.consumableCost, 0);
    const netProfit = financialSummary.reduce((sum, h) => sum + h.netProfit, 0);
    const totalCommission = financialSummary.reduce((sum, h) => sum + h.commissionAmount, 0);

    const transactions = await req.prisma.doctorCommissionTransaction.findMany({
      where: { doctorId: doctor.id, type: 'PAYMENT' }
    });
    const commissionPaid = transactions.reduce((sum, t) => sum + t.amount, 0);

    res.json({
      todaysVisits,
      completedCases,
      upcomingCases,
      financialSummary: {
        totalRevenue,
        totalConsumableCosts: totalCosts,
        netEligibleProfit: netProfit,
        commissionRate: doctor.commissionRate,
        totalCommissionEarned: totalCommission,
        commissionPaid,
        remainingBalance: totalCommission - commissionPaid
      },
      recentActivity
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;