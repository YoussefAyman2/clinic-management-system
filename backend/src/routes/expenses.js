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

// Get all expenses (ADMIN only)
router.get('/', requireRole('ADMIN'), [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('category').optional().isString(),
  query('dateFrom').optional({ values: 'falsy' }).isISO8601(),
  query('dateTo').optional({ values: 'falsy' }).isISO8601(),
  query('search').optional().isString(),
  validate
], async (req, res, next) => {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 20;
    const skip = (page - 1) * limit;

    const where = {};
    if (req.query.category) where.category = req.query.category;
    if (req.query.search) {
      where.OR = [
        { name: { contains: req.query.search, mode: 'insensitive' } },
        { nameAr: { contains: req.query.search, mode: 'insensitive' } },
        { description: { contains: req.query.search, mode: 'insensitive' } }
      ];
    }
    if (req.query.dateFrom || req.query.dateTo) {
      where.date = {};
      if (req.query.dateFrom) where.date.gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) where.date.lte = new Date(req.query.dateTo);
    }

    const [expenses, total] = await Promise.all([
      req.prisma.expense.findMany({
        where,
        orderBy: { date: 'desc' },
        skip,
        take: limit
      }),
      req.prisma.expense.count({ where })
    ]);

    // Calculate total
    const totalAmount = expenses.reduce((sum, e) => sum + e.amount, 0);

    // Get categories
    const categories = await req.prisma.expense.groupBy({
      by: ['category'],
      _sum: { amount: true },
      where: req.query.dateFrom || req.query.dateTo ? {
        date: where.date
      } : {}
    });

    res.json({
      expenses,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      summary: { totalAmount, categories }
    });
  } catch (error) {
    next(error);
  }
});

// Create expense (ADMIN only)
router.post('/', requireRole('ADMIN'), [
  body('name').notEmpty().trim(),
  body('nameAr').optional().isString(),
  body('category').notEmpty(),
  body('amount').isFloat({ min: 0.01 }),
  body('date').isISO8601(),
  body('description').optional().isString(),
  validate
], async (req, res, next) => {
  try {
    const { name, nameAr, category, amount, date, description } = req.body;

    const expense = await req.prisma.expense.create({
      data: {
        name,
        nameAr,
        category,
        amount,
        date: new Date(date),
        description,
        createdBy: req.user.id
      }
    });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'CREATE_EXPENSE',
        entity: 'Expense',
        entityId: expense.id,
        newData: JSON.stringify({ name, category, amount, date }),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.status(201).json(expense);
  } catch (error) {
    next(error);
  }
});

// Get expense by ID (ADMIN only)
router.get('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const expense = await req.prisma.expense.findUnique({
      where: { id: req.params.id }
    });

    if (!expense) {
      throw new AppError('Expense not found', 404);
    }

    res.json(expense);
  } catch (error) {
    next(error);
  }
});

// Update expense (ADMIN only)
router.put('/:id', requireRole('ADMIN'), [
  body('name').optional().notEmpty().trim(),
  body('nameAr').optional().isString(),
  body('category').optional().notEmpty(),
  body('amount').optional().isFloat({ min: 0.01 }),
  body('date').optional({ values: 'falsy' }).isISO8601(),
  body('description').optional().isString(),
  validate
], async (req, res, next) => {
  try {
    const { name, nameAr, category, amount, date, description } = req.body;

    const expense = await req.prisma.expense.findUnique({ where: { id: req.params.id } });
    if (!expense) {
      throw new AppError('Expense not found', 404);
    }

    const updated = await req.prisma.expense.update({
      where: { id: req.params.id },
      data: { name, nameAr, category, amount, date: date ? new Date(date) : undefined, description }
    });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'UPDATE_EXPENSE',
        entity: 'Expense',
        entityId: expense.id,
        oldData: { name: expense.name, category: expense.category, amount: expense.amount },
        newData: JSON.stringify({ name, category, amount }),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// Delete expense (ADMIN only)
router.delete('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const expense = await req.prisma.expense.findUnique({ where: { id: req.params.id } });
    if (!expense) {
      throw new AppError('Expense not found', 404);
    }

    await req.prisma.expense.delete({ where: { id: req.params.id } });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'DELETE_EXPENSE',
        entity: 'Expense',
        entityId: req.params.id,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.json({ message: 'Expense deleted successfully' });
  } catch (error) {
    next(error);
  }
});

// Get expense categories (ADMIN only)
router.get('/categories/list', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const categories = await req.prisma.expense.groupBy({
      by: ['category'],
      _sum: { amount: true },
      orderBy: { _sum: { amount: 'desc' } }
    });

    res.json(categories.map(c => ({
      category: c.category,
      totalAmount: c._sum.amount || 0
    })));
  } catch (error) {
    next(error);
  }
});

module.exports = router;