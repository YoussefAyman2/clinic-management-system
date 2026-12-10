const express = require('express');
const { query, body, validationResult } = require('express-validator');
const { AppError } = require('../middleware/errorHandler');
const { requireRole, authMiddleware } = require('../middleware/auth');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

// Get notifications for current user
router.get('/', authMiddleware, async (req, res, next) => {
  try {
    const limit = req.query.limit ? Math.min(parseInt(req.query.limit), 100) : 20;
    const page = req.query.page || 1;
    const skip = (page - 1) * limit;

    const where = { userId: req.user.id };

    const [notifications, total, unreadCount] = await Promise.all([
      req.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: { user: { select: { fullName: true, role: true } } }
      }),
      req.prisma.notification.count({ where }),
      req.prisma.notification.count({ where: { userId: req.user.id, read: false } })
    ]);

    res.json({
      notifications,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      unreadCount
    });
  } catch (error) {
    next(error);
  }
});

// Get unread count for current user
router.get('/unread-count', authMiddleware, async (req, res, next) => {
  try {
    const unreadCount = await req.prisma.notification.count({
      where: { userId: req.user.id, read: false }
    });
    res.json({ unreadCount });
  } catch (error) {
    next(error);
  }
});

// Mark notification as read
router.put('/:id/read', authMiddleware, async (req, res, next) => {
  try {
    const notification = await req.prisma.notification.findFirst({
      where: { id: req.params.id, userId: req.user.id }
    });
    if (!notification) {
      throw new AppError('Notification not found', 404);
    }

    const updated = await req.prisma.notification.update({
      where: { id: notification.id },
      data: { read: true }
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// Mark all notifications as read
router.put('/read-all', authMiddleware, async (req, res, next) => {
  try {
    const updated = await req.prisma.notification.updateMany({
      where: { userId: req.user.id, read: false },
      data: { read: true }
    });

    res.json({ count: updated.count });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
