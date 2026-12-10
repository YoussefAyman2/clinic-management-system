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

// Doctor report (DOCTOR for own, ADMIN for all)
router.get('/doctor/:doctorId', [
  query('dateFrom').optional({ values: 'falsy' }).isISO8601(),
  query('dateTo').optional({ values: 'falsy' }).isISO8601(),
  query('period').optional().isIn(['daily', 'weekly', 'monthly', 'yearly']),
  validate
], async (req, res, next) => {
  try {
    const { doctorId } = req.params;

    // Check permissions
    if (req.user.role === 'DOCTOR') {
      const doctor = req.user.doctor;
      if (doctor.id !== doctorId) {
        throw new AppError('Access denied', 403);
      }
    } else if (req.user.role !== 'ADMIN') {
      throw new AppError('Access denied', 403);
    }

    const doctor = await req.prisma.doctor.findUnique({
      where: { id: doctorId },
      include: { user: { select: { fullName: true } } }
    });

    if (!doctor) {
      throw new AppError('Doctor not found', 404);
    }

    // Build date filter
    let dateFilter = {};
    if (req.query.dateFrom || req.query.dateTo) {
      if (req.query.dateFrom) dateFilter.gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) dateFilter.lte = new Date(req.query.dateTo);
    } else if (req.query.period) {
      const now = new Date();
      switch (req.query.period) {
        case 'daily':
          dateFilter.gte = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case 'weekly':
          const dayOfWeek = now.getDay();
          dateFilter.gte = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek);
          break;
        case 'monthly':
          dateFilter.gte = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        case 'yearly':
          dateFilter.gte = new Date(now.getFullYear(), 0, 1);
          break;
      }
    }

    const where = { doctorId };
    if (Object.keys(dateFilter).length > 0) {
      where.calculatedAt = dateFilter;
    }

    // Get commission history
    const history = await req.prisma.doctorCommissionHistory.findMany({
      where,
      include: {
        visit: {
          include: {
            patient: { select: { fullName: true, patientId: true } },
            services: { include: { service: { select: { name: true } } } }
          }
        }
      },
      orderBy: { calculatedAt: 'desc' }
    });

    // Get payments
    const transactions = await req.prisma.doctorCommissionTransaction.findMany({
      where: { doctorId, type: 'PAYMENT' }
    });

    const totalCommission = history.reduce((sum, h) => sum + h.commissionAmount, 0);
    const totalPaid = transactions.reduce((sum, t) => sum + t.amount, 0);
    const totalRevenue = history.reduce((sum, h) => sum + h.revenue, 0);
    const totalCosts = history.reduce((sum, h) => sum + h.consumableCost, 0);
    const totalDiscounts = history.reduce((sum, h) => sum + h.discount, 0);
    const netProfit = history.reduce((sum, h) => sum + h.netProfit, 0);

    // Group by date for charts
    const dailyData = history.reduce((acc, h) => {
      const date = h.calculatedAt.toISOString().split('T')[0];
      if (!acc[date]) {
        acc[date] = { date, revenue: 0, costs: 0, profit: 0, commission: 0, visits: 0 };
      }
      acc[date].revenue += h.revenue;
      acc[date].costs += h.consumableCost;
      acc[date].profit += h.netProfit;
      acc[date].commission += h.commissionAmount;
      acc[date].visits += 1;
      return acc;
    }, {});

    // Get assigned patients
    const assignedPatients = await req.prisma.visit.groupBy({
      by: ['patientId'],
      where: { doctorId, status: 'COMPLETED', ...(Object.keys(dateFilter).length > 0 ? { visitDate: dateFilter } : {}) }
    });

    res.json({
      doctor: {
        id: doctor.id,
        name: doctor.user.fullName,
        commissionRate: doctor.commissionRate
      },
      summary: {
        totalAssignedPatients: assignedPatients.length,
        totalCompletedVisits: history.length,
        totalServiceRevenue: totalRevenue,
        totalConsumableCosts: totalCosts,
        totalDiscounts,
        netEligibleProfit: netProfit,
        commissionPercentage: doctor.commissionRate,
        totalCommissionEarned: totalCommission,
        commissionPaid: totalPaid,
        remainingCommissionBalance: totalCommission - totalPaid
      },
      details: history.map(h => ({
        patientName: h.visit.patient.fullName,
        visitId: h.visit.visitId,
        visitDate: h.visit.visitDate,
        services: h.visit.services.map(s => s.service.name).join(', '),
        revenue: h.revenue,
        directCosts: h.consumableCost,
        netProfit: h.netProfit,
        appliedCommissionPercentage: h.commissionRate,
        doctorCommission: h.commissionAmount
      })),
      chartData: Object.values(dailyData).sort((a, b) => a.date.localeCompare(b.date))
    });
  } catch (error) {
    next(error);
  }
});

// Admin financial dashboard
router.get('/admin/financial', requireRole('ADMIN'), [
  query('dateFrom').optional({ values: 'falsy' }).isISO8601(),
  query('dateTo').optional({ values: 'falsy' }).isISO8601(),
  query('period').optional().isIn(['daily', 'weekly', 'monthly', 'yearly']),
  validate
], async (req, res, next) => {
  try {
    // Build date filter
    let dateFilter = {};
    if (req.query.dateFrom || req.query.dateTo) {
      if (req.query.dateFrom) dateFilter.gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) dateFilter.lte = new Date(req.query.dateTo);
    } else if (req.query.period) {
      const now = new Date();
      switch (req.query.period) {
        case 'daily':
          dateFilter.gte = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case 'weekly':
          const dayOfWeek = now.getDay();
          dateFilter.gte = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek);
          break;
        case 'monthly':
          dateFilter.gte = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        case 'yearly':
          dateFilter.gte = new Date(now.getFullYear(), 0, 1);
          break;
      }
    }

    const visitWhere = { status: 'COMPLETED' };
    if (Object.keys(dateFilter).length > 0) {
      visitWhere.visitDate = dateFilter;
    }

    // Total revenue from completed visits
    const visits = await req.prisma.visit.findMany({
      where: visitWhere,
      include: {
        services: true,
        consumables: true,
        doctor: { include: { user: { select: { fullName: true } } } }
      }
    });

    const totalRevenue = visits.reduce((sum, v) => sum + v.totalAmount, 0);
    const totalCollected = visits.reduce((sum, v) => sum + v.paidAmount, 0);
    const outstandingBalances = visits.reduce((sum, v) => sum + v.remainingBalance, 0);
    const totalConsumableCosts = visits.reduce((sum, v) => sum + v.consumableCost, 0);
    const totalCommissions = visits.reduce((sum, v) => sum + v.commissionAmount, 0);

    // Inventory purchases
    const purchaseMovements = await req.prisma.inventoryMovement.findMany({
      where: {
        type: 'PURCHASE',
        ...(Object.keys(dateFilter).length > 0 ? { performedAt: dateFilter } : {})
      }
    });
    const inventoryPurchases = purchaseMovements.reduce((sum, m) => sum + m.totalCost, 0);

    // General expenses
    const expenseWhere = {};
    if (Object.keys(dateFilter).length > 0) {
      expenseWhere.date = dateFilter;
    }
    const expenses = await req.prisma.expense.findMany({ where: expenseWhere });
    const generalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

    // Net profit
    const netProfit = totalRevenue - totalConsumableCosts - totalCommissions - inventoryPurchases - generalExpenses;

    // By doctor breakdown
    const doctorBreakdown = {};
    for (const visit of visits) {
      const doctorId = visit.doctorId;
      const doctorName = visit.doctor.user.fullName;
      if (!doctorBreakdown[doctorId]) {
        doctorBreakdown[doctorId] = {
          doctorId,
          doctorName,
          commissionRate: visit.commissionRate,
          visits: 0,
          revenue: 0,
          consumableCosts: 0,
          netProfit: 0,
          commission: 0
        };
      }
      doctorBreakdown[doctorId].visits += 1;
      doctorBreakdown[doctorId].revenue += visit.totalAmount;
      doctorBreakdown[doctorId].consumableCosts += visit.consumableCost;
      doctorBreakdown[doctorId].netProfit += visit.netProfit;
      doctorBreakdown[doctorId].commission += visit.commissionAmount;
    }

    // Chart data - daily aggregation
    const dailyData = visits.reduce((acc, v) => {
      const date = v.visitDate.toISOString().split('T')[0];
      if (!acc[date]) {
        acc[date] = { date, revenue: 0, expenses: 0, consumableCosts: 0, commissions: 0, profit: 0 };
      }
      acc[date].revenue += v.totalAmount;
      acc[date].consumableCosts += v.consumableCost;
      acc[date].commissions += v.commissionAmount;
      acc[date].profit += v.netProfit;
      return acc;
    }, {});

    // Add expenses to daily data
    for (const expense of expenses) {
      const date = expense.date.toISOString().split('T')[0];
      if (!dailyData[date]) {
        dailyData[date] = { date, revenue: 0, expenses: 0, consumableCosts: 0, commissions: 0, profit: 0 };
      }
      dailyData[date].expenses += expense.amount;
      dailyData[date].profit -= expense.amount;
    }

    // Add inventory purchases to daily data
    for (const movement of purchaseMovements) {
      const date = movement.performedAt.toISOString().split('T')[0];
      if (!dailyData[date]) {
        dailyData[date] = { date, revenue: 0, expenses: 0, consumableCosts: 0, commissions: 0, profit: 0 };
      }
      dailyData[date].expenses += movement.totalCost;
      dailyData[date].profit -= movement.totalCost;
    }

    res.json({
      summary: {
        totalRevenue,
        totalCollected,
        outstandingBalances,
        totalConsumableCosts,
        inventoryPurchases,
        generalExpenses,
        totalCommissions,
        netProfit
      },
      doctorBreakdown: Object.values(doctorBreakdown),
      chartData: Object.values(dailyData).sort((a, b) => a.date.localeCompare(b.date))
    });
  } catch (error) {
    next(error);
  }
});

// Doctor performance comparison (ADMIN only)
router.get('/admin/doctors-performance', requireRole('ADMIN'), [
  query('dateFrom').optional({ values: 'falsy' }).isISO8601(),
  query('dateTo').optional({ values: 'falsy' }).isISO8601(),
  validate
], async (req, res, next) => {
  try {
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

      return {
        doctorId: doctor.id,
        doctorName: doctor.user.fullName,
        commissionRate: doctor.commissionRate,
        totalVisits: history.length,
        totalRevenue,
        totalCosts,
        netProfit,
        totalCommission,
        avgRevenuePerVisit: history.length > 0 ? totalRevenue / history.length : 0
      };
    });

    res.json(performance.sort((a, b) => b.totalRevenue - a.totalRevenue));
  } catch (error) {
    next(error);
  }
});

// Patient outstanding balances report
router.get('/patients/outstanding', requireRole('ADMIN', 'RECEPTION'), [
  query('minAmount').optional().isFloat({ min: 0 }),
  validate
], async (req, res, next) => {
  try {
    const minAmount = req.query.minAmount ? parseFloat(req.query.minAmount) : 0.01;

    const patients = await req.prisma.patient.findMany({
      include: {
        visits: {
          where: { status: { in: ['COMPLETED', 'IN_PROGRESS'] } },
          include: { payments: true }
        }
      }
    });

    const outstanding = patients.map(patient => {
      const totalCharges = patient.visits.reduce((sum, v) => sum + v.totalAmount, 0);
      const totalPaid = patient.visits.reduce((sum, v) =>
        sum + v.payments.reduce((pSum, p) => pSum + p.amount, 0), 0);
      const balance = totalCharges - totalPaid;

      return {
        patientId: patient.id,
        patientCode: patient.patientId,
        fullName: patient.fullName,
        phone: patient.phone,
        totalCharges,
        totalPaid,
        outstandingBalance: balance
      };
    }).filter(p => p.outstandingBalance >= minAmount)
      .sort((a, b) => b.outstandingBalance - a.outstandingBalance);

    res.json(outstanding);
  } catch (error) {
    next(error);
  }
});

// Revenue report (ADMIN, DOCTOR)
router.get('/revenue', async (req, res, next) => {
  try {
    // Check permissions
    if (req.user.role === 'DOCTOR') {
      if (!req.user.doctor) throw new AppError('Doctor profile not found', 404);
    } else if (req.user.role !== 'ADMIN') {
      throw new AppError('Access denied', 403);
    }

    // Build date filter
    let dateFilter = {};
    if (req.query.dateFrom || req.query.dateTo) {
      if (req.query.dateFrom) dateFilter.gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) dateFilter.lte = new Date(req.query.dateTo);
    } else if (req.query.period) {
      const now = new Date();
      switch (req.query.period) {
        case 'daily':
          dateFilter.gte = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case 'weekly':
          const dayOfWeek = now.getDay();
          dateFilter.gte = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek);
          break;
        case 'monthly':
          dateFilter.gte = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        case 'yearly':
          dateFilter.gte = new Date(now.getFullYear(), 0, 1);
          break;
      }
    }

    // Add doctor filter
    const doctorFilter = req.query.doctorId || (req.user.role === 'DOCTOR' ? req.user.doctor.id : null);
    const visitWhere = { status: 'COMPLETED' };
    if (Object.keys(dateFilter).length > 0) {
      visitWhere.visitDate = dateFilter;
    }
    if (doctorFilter) {
      visitWhere.doctorId = doctorFilter;
    }

    const visits = await req.prisma.visit.findMany({
      where: visitWhere,
      include: {
        services: { include: { service: { select: { name: true } } } },
        doctor: { include: { user: { select: { fullName: true } } } }
      }
    });

    // Daily revenue data for chart
    const dailyData = visits.reduce((acc, v) => {
      const date = v.visitDate.toISOString().split('T')[0];
      if (!acc[date]) {
        acc[date] = { date, revenue: 0 };
      }
      acc[date].revenue += v.totalAmount;
      return acc;
    }, {});

    // Revenue by service
    const serviceRevenue = visits.reduce((acc, v) => {
      v.services.forEach(s => {
        const name = s.service?.name || 'Unknown';
        if (!acc[name]) {
          acc[name] = { name, amount: 0 };
        }
        acc[name].amount += s.totalPrice;
      });
      return acc;
    }, {});

    // Revenue by doctor (admin only)
    const doctorRevenue = visits.reduce((acc, v) => {
      const name = v.doctor?.user?.fullName || 'Unknown';
      if (!acc[name]) {
        acc[name] = { name, amount: 0 };
      }
      acc[name].amount += v.totalAmount;
      return acc;
    }, {});

    // Monthly revenue
    const monthlyData = visits.reduce((acc, v) => {
      const month = v.visitDate.toISOString().slice(0, 7);
      if (!acc[month]) {
        acc[month] = { month, revenue: 0 };
      }
      acc[month].revenue += v.totalAmount;
      return acc;
    }, {});

    // Get expenses for the same period
    const expenseWhere = {};
    if (Object.keys(dateFilter).length > 0) {
      expenseWhere.date = dateFilter;
    }
    const expenses = await req.prisma.expense.findMany({ where: expenseWhere });

    const monthlyExpenses = expenses.reduce((acc, e) => {
      const month = e.date.toISOString().slice(0, 7);
      if (!acc[month]) {
        acc[month] = { month, expenses: 0 };
      }
      acc[month].expenses += e.amount;
      return acc;
    }, {});

    res.json({
      daily: Object.values(dailyData).sort((a, b) => a.date.localeCompare(b.date)),
      monthly: Object.values(monthlyData).sort((a, b) => a.month.localeCompare(b.month)),
      byService: Object.values(serviceRevenue).sort((a, b) => b.amount - a.amount),
      byDoctor: Object.values(doctorRevenue).sort((a, b) => b.amount - a.amount)
    });
  } catch (error) {
    next(error);
  }
});

// Patient report
router.get('/patients', async (req, res, next) => {
  try {
    if (req.user.role !== 'ADMIN' && req.user.role !== 'RECEPTION') {
      throw new AppError('Access denied', 403);
    }

    // Build date filter
    let dateFilter = {};
    if (req.query.dateFrom || req.query.dateTo) {
      if (req.query.dateFrom) dateFilter.gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) dateFilter.lte = new Date(req.query.dateTo);
    } else if (req.query.period) {
      const now = new Date();
      switch (req.query.period) {
        case 'daily':
          dateFilter.gte = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case 'weekly':
          const dayOfWeek = now.getDay();
          dateFilter.gte = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek);
          break;
        case 'monthly':
          dateFilter.gte = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        case 'yearly':
          dateFilter.gte = new Date(now.getFullYear(), 0, 1);
          break;
      }
    }

    const patientWhere = {};
    if (Object.keys(dateFilter).length > 0) {
      patientWhere.createdAt = dateFilter;
    }

    const patients = await req.prisma.patient.findMany({
      where: patientWhere,
      include: {
        visits: {
          where: { status: { in: ['COMPLETED', 'IN_PROGRESS'] } },
          select: { id: true }
        }
      }
    });

    // New vs returning
    const newPatients = patients.filter(p => p.visits.length === 1).length;
    const returningPatients = patients.filter(p => p.visits.length > 1).length;

    // By age group
    const ageGroups = { '0-18': 0, '19-35': 0, '36-50': 0, '51-65': 0, '65+': 0 };
    patients.forEach(p => {
      if (p.age) {
        if (p.age <= 18) ageGroups['0-18']++;
        else if (p.age <= 35) ageGroups['19-35']++;
        else if (p.age <= 50) ageGroups['36-50']++;
        else if (p.age <= 65) ageGroups['51-65']++;
        else ageGroups['65+']++;
      }
    });

    // By gender (assuming we don't have gender field, skip)
    const byGender = [];

    // Daily trends for new patients
    const newPatientTrends = patients
      .filter(p => p.visits.length === 1)
      .reduce((acc, p) => {
        const date = p.createdAt.toISOString().split('T')[0];
        if (!acc[date]) acc[date] = { date, count: 0 };
        acc[date].count++;
        return acc;
      }, {});

    const returningPatientTrends = patients
      .filter(p => p.visits.length > 1)
      .reduce((acc, p) => {
        const date = p.visits[0]?.visitDate?.toISOString().split('T')[0] || p.createdAt.toISOString().split('T')[0];
        if (!acc[date]) acc[date] = { date, count: 0 };
        acc[date].count++;
        return acc;
      }, {});

    res.json({
      new: Object.values(newPatientTrends).sort((a, b) => a.date.localeCompare(b.date)),
      returning: Object.values(returningPatientTrends).sort((a, b) => a.date.localeCompare(b.date)),
      byAge: Object.entries(ageGroups).map(([ageGroup, count]) => ({ ageGroup, count })).filter(g => g.count > 0),
      byGender: byGender,
      totalNew: newPatients,
      totalReturning: returningPatients
    });
  } catch (error) {
    next(error);
  }
});

// Visits report
router.get('/visits', async (req, res, next) => {
  try {
    if (req.user.role !== 'ADMIN' && req.user.role !== 'RECEPTION' && req.user.role !== 'DOCTOR') {
      throw new AppError('Access denied', 403);
    }

    // Build date filter
    let dateFilter = {};
    if (req.query.dateFrom || req.query.dateTo) {
      if (req.query.dateFrom) dateFilter.gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) dateFilter.lte = new Date(req.query.dateTo);
    } else if (req.query.period) {
      const now = new Date();
      switch (req.query.period) {
        case 'daily':
          dateFilter.gte = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case 'weekly':
          const dayOfWeek = now.getDay();
          dateFilter.gte = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek);
          break;
        case 'monthly':
          dateFilter.gte = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        case 'yearly':
          dateFilter.gte = new Date(now.getFullYear(), 0, 1);
          break;
      }
    }

    const doctorFilter = req.query.doctorId || (req.user.role === 'DOCTOR' ? req.user.doctor.id : null);
    const visitWhere = {};
    if (Object.keys(dateFilter).length > 0) {
      visitWhere.visitDate = dateFilter;
    }
    if (doctorFilter) {
      visitWhere.doctorId = doctorFilter;
    }

    const visits = await req.prisma.visit.findMany({
      where: visitWhere,
      include: {
        doctor: { include: { user: { select: { fullName: true } } } },
        services: { include: { service: { select: { name: true } } } }
      }
    });

    // By status
    const statusGroups = visits.reduce((acc, v) => {
      if (!acc[v.status]) acc[v.status] = { status: v.status, count: 0 };
      acc[v.status].count++;
      return acc;
    }, {});

    // By doctor
    const doctorGroups = visits.reduce((acc, v) => {
      const name = v.doctor?.user?.fullName || 'Unknown';
      if (!acc[name]) acc[name] = { name, count: 0 };
      acc[name].count++;
      return acc;
    }, {});

    // By service
    const serviceGroups = visits.reduce((acc, v) => {
      v.services.forEach(s => {
        const name = s.service?.name || 'Unknown';
        if (!acc[name]) acc[name] = { name, count: 0 };
        acc[name].count++;
      });
      return acc;
    }, {});

    // Daily trends
    const trends = visits.reduce((acc, v) => {
      const date = v.visitDate.toISOString().split('T')[0];
      if (!acc[date]) {
        acc[date] = { date, total: 0, completed: 0 };
      }
      acc[date].total++;
      if (v.status === 'COMPLETED') acc[date].completed++;
      return acc;
    }, {});

    res.json({
      byStatus: Object.values(statusGroups),
      byDoctor: Object.values(doctorGroups).sort((a, b) => b.count - a.count),
      byService: Object.values(serviceGroups).sort((a, b) => b.count - a.count),
      trends: Object.values(trends).sort((a, b) => a.date.localeCompare(b.date))
    });
  } catch (error) {
    next(error);
  }
});

// Doctor performance report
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

      return {
        doctorId: doctor.id,
        doctorName: doctor.user.fullName,
        commissionRate: doctor.commissionRate,
        totalVisits: history.length,
        totalRevenue,
        totalCosts,
        netProfit,
        totalCommission,
        avgRevenuePerVisit: history.length > 0 ? totalRevenue / history.length : 0,
        avgCommissionRate: history.length > 0 ? history.reduce((s, h) => s + h.commissionRate, 0) / history.length : 0
      };
    });

    res.json(performance.sort((a, b) => b.totalRevenue - a.totalRevenue));
  } catch (error) {
    next(error);
  }
});

// Inventory report
router.get('/inventory', async (req, res, next) => {
  try {
    if (req.user.role !== 'ADMIN' && req.user.role !== 'RECEPTION') {
      throw new AppError('Access denied', 403);
    }

    // Build date filter
    let dateFilter = {};
    if (req.query.dateFrom || req.query.dateTo) {
      if (req.query.dateFrom) dateFilter.gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) dateFilter.lte = new Date(req.query.dateTo);
    }

    // Low stock items
    const lowStockItems = await req.prisma.inventoryItem.findMany({
      where: { isActive: true },
      orderBy: { quantity: 'asc' }
    });
    const lowStock = lowStockItems.filter((item) => item.quantity <= item.minStockLevel);

    // Expiring items
    const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const expiring = await req.prisma.inventoryItem.findMany({
      where: {
        isActive: true,
        expirationDate: { lte: thirtyDaysFromNow }
      },
      orderBy: { expirationDate: 'asc' }
    });

    // Recent movements
    const movements = await req.prisma.inventoryMovement.findMany({
      where: dateFilter,
      include: { item: { select: { name: true } } },
      orderBy: { performedAt: 'desc' },
      take: 50
    });

    res.json({ lowStock, expiring, movements });
  } catch (error) {
    next(error);
  }
});

// Financial summary for reports
router.get('/financial-summary', async (req, res, next) => {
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

    const visitWhere = { status: 'COMPLETED' };
    if (Object.keys(dateFilter).length > 0) {
      visitWhere.visitDate = dateFilter;
    }

    const visits = await req.prisma.visit.findMany({
      where: visitWhere,
      include: {
        services: true,
        consumables: true,
        doctor: { include: { user: { select: { fullName: true } } } }
      }
    });

    const totalRevenue = visits.reduce((sum, v) => sum + v.totalAmount, 0);
    const totalCollected = visits.reduce((sum, v) => sum + v.paidAmount, 0);
    const outstandingBalances = visits.reduce((sum, v) => sum + v.remainingBalance, 0);
    const totalConsumableCosts = visits.reduce((sum, v) => sum + v.consumableCost, 0);
    const totalCommissions = visits.reduce((sum, v) => sum + v.commissionAmount, 0);

    // Inventory purchases
    const purchaseWhere = { type: 'PURCHASE' };
    if (Object.keys(dateFilter).length > 0) {
      purchaseWhere.performedAt = dateFilter;
    }
    const purchaseMovements = await req.prisma.inventoryMovement.findMany({ where: purchaseWhere });
    const inventoryPurchases = purchaseMovements.reduce((sum, m) => sum + m.totalCost, 0);

    // General expenses
    const expenseWhere = {};
    if (Object.keys(dateFilter).length > 0) {
      expenseWhere.date = dateFilter;
    }
    const expenses = await req.prisma.expense.findMany({ where: expenseWhere });
    const generalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

    // Expenses by category
    const expensesByCategory = expenses.reduce((acc, e) => {
      if (!acc[e.category]) acc[e.category] = { category: e.category, amount: 0 };
      acc[e.category].amount += e.amount;
      return acc;
    }, {});

    // Net profit
    const netProfit = totalRevenue - totalConsumableCosts - totalCommissions - inventoryPurchases - generalExpenses;

    // Monthly data
    const monthlyData = visits.reduce((acc, v) => {
      const month = v.visitDate.toISOString().slice(0, 7);
      if (!acc[month]) {
        acc[month] = { month, revenue: 0, expenses: 0 };
      }
      acc[month].revenue += v.totalAmount;
      return acc;
    }, {});

    for (const expense of expenses) {
      const month = expense.date.toISOString().slice(0, 7);
      if (!monthlyData[month]) {
        monthlyData[month] = { month, revenue: 0, expenses: 0 };
      }
      monthlyData[month].expenses += expense.amount;
    }

    for (const movement of purchaseMovements) {
      const month = movement.performedAt.toISOString().slice(0, 7);
      if (!monthlyData[month]) {
        monthlyData[month] = { month, revenue: 0, expenses: 0 };
      }
      monthlyData[month].expenses += movement.totalCost;
    }

    res.json({
      revenue: totalRevenue,
      expenses: generalExpenses + inventoryPurchases + totalConsumableCosts + totalCommissions,
      net: netProfit,
      outstanding: outstandingBalances,
      expensesByCategory: Object.values(expensesByCategory).sort((a, b) => b.amount - a.amount),
      monthly: Object.values(monthlyData).sort((a, b) => a.month.localeCompare(b.month))
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;