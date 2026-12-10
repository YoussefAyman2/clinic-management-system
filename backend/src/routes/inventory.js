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

// Get all inventory items (all roles can view, ADMIN can manage)
router.get('/', [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('search').optional().isString(),
  query('lowStock').optional().isBoolean(),
  query('expiring').optional().isBoolean(),
  validate
], async (req, res, next) => {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 50;
    const skip = (page - 1) * limit;

    const where = { isActive: true };

    if (req.query.search) {
      where.OR = [
        { name: { contains: req.query.search, mode: 'insensitive' } },
        { nameAr: { contains: req.query.search, mode: 'insensitive' } },
        { sku: { contains: req.query.search, mode: 'insensitive' } }
      ];
    }

    if (req.query.expiring === 'true') {
      where.expirationDate = { lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) };
    }

    let items;
    let total;

    if (req.query.lowStock === 'true') {
      const all = await req.prisma.inventoryItem.findMany({
        where,
        orderBy: { name: 'asc' }
      });
      const lowStock = all.filter(item => item.quantity <= item.minStockLevel);
      total = lowStock.length;
      items = lowStock.slice(skip, skip + limit);
    } else {
      const [found, count] = await Promise.all([
        req.prisma.inventoryItem.findMany({
          where,
          orderBy: { name: 'asc' },
          skip,
          take: limit
        }),
        req.prisma.inventoryItem.count({ where })
      ]);
      items = found;
      total = count;
    }

    // Calculate total stock value
    const totalValue = items.reduce((sum, item) => sum + (item.quantity * item.unitCost), 0);

    // Low stock alerts
    const lowStockItems = items.filter(item => item.quantity <= item.minStockLevel);

    // Expiring items
    const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const expiringItems = items.filter(item =>
      item.expirationDate && item.expirationDate <= thirtyDaysFromNow
    );

    res.json({
      items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      summary: {
        totalValue,
        lowStockCount: lowStockItems.length,
        expiringCount: expiringItems.length,
        lowStockItems: lowStockItems.slice(0, 10),
        expiringItems: expiringItems.slice(0, 10)
      }
    });
  } catch (error) {
    next(error);
  }
});

// Create inventory item (ADMIN only)
router.post('/', requireRole('ADMIN'), [
  body('name').notEmpty().trim(),
  body('nameAr').optional().isString(),
  body('sku').notEmpty().trim(),
  body('description').optional().isString(),
  body('descriptionAr').optional().isString(),
  body('quantity').isInt({ min: 0 }),
  body('unit').notEmpty(),
  body('unitCost').isFloat({ min: 0 }),
  body('minStockLevel').optional().isInt({ min: 0 }),
  body('expirationDate').optional().isISO8601(),
  validate
], async (req, res, next) => {
  try {
    const { name, nameAr, sku, description, descriptionAr, quantity, unit, unitCost, minStockLevel, expirationDate } = req.body;

    const existing = await req.prisma.inventoryItem.findUnique({ where: { sku } });
    if (existing) {
      throw new AppError('SKU already exists', 400);
    }

    const item = await req.prisma.inventoryItem.create({
      data: {
        name,
        nameAr,
        sku,
        description,
        descriptionAr,
        quantity,
        unit,
        unitCost,
        minStockLevel: minStockLevel || 10,
        expirationDate: expirationDate ? new Date(expirationDate) : null
      }
    });

    // Record initial stock as purchase movement
    if (quantity > 0) {
      await req.prisma.inventoryMovement.create({
        data: {
          itemId: item.id,
          type: 'PURCHASE',
          quantity,
          unitCost,
          totalCost: quantity * unitCost,
          reference: 'Initial Stock',
          notes: 'Initial inventory entry',
          performedBy: req.user.id
        }
      });
    }

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'CREATE_INVENTORY_ITEM',
        entity: 'InventoryItem',
        entityId: item.id,
        newData: JSON.stringify({ name, sku, quantity, unitCost }),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.status(201).json(item);
  } catch (error) {
    next(error);
  }
});

// Get inventory item by ID
router.get('/:id', async (req, res, next) => {
  try {
    const item = await req.prisma.inventoryItem.findUnique({
      where: { id: req.params.id },
      include: {
        movements: {
          orderBy: { performedAt: 'desc' },
          take: 20
        },
        visitConsumables: {
          include: { visit: { include: { patient: { select: { fullName: true } } } } },
          orderBy: { recordedAt: 'desc' },
          take: 20
        }
      }
    });

    if (!item) {
      throw new AppError('Inventory item not found', 404);
    }

    res.json(item);
  } catch (error) {
    next(error);
  }
});

// Update inventory item (ADMIN only)
router.put('/:id', requireRole('ADMIN'), [
  body('name').optional().notEmpty().trim(),
  body('nameAr').optional().isString(),
  body('description').optional().isString(),
  body('descriptionAr').optional().isString(),
  body('unit').optional().notEmpty(),
  body('unitCost').optional().isFloat({ min: 0 }),
  body('minStockLevel').optional().isInt({ min: 0 }),
  body('expirationDate').optional().isISO8601(),
  body('isActive').optional().isBoolean(),
  validate
], async (req, res, next) => {
  try {
    const { name, nameAr, description, descriptionAr, unit, unitCost, minStockLevel, expirationDate, isActive } = req.body;

    const item = await req.prisma.inventoryItem.findUnique({ where: { id: req.params.id } });
    if (!item) {
      throw new AppError('Inventory item not found', 404);
    }

    const updated = await req.prisma.inventoryItem.update({
      where: { id: req.params.id },
      data: { name, nameAr, description, descriptionAr, unit, unitCost, minStockLevel, expirationDate: expirationDate ? new Date(expirationDate) : null, isActive }
    });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'UPDATE_INVENTORY_ITEM',
        entity: 'InventoryItem',
        entityId: item.id,
        oldData: { name: item.name, unitCost: item.unitCost, minStockLevel: item.minStockLevel },
        newData: JSON.stringify({ name, unitCost, minStockLevel }),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// Record stock purchase (ADMIN only)
router.post('/:id/purchase', requireRole('ADMIN'), [
  body('quantity').isInt({ min: 1 }),
  body('unitCost').isFloat({ min: 0 }),
  body('notes').optional().isString(),
  validate
], async (req, res, next) => {
  try {
    const { quantity, unitCost, notes } = req.body;
    const itemId = req.params.id;

    const item = await req.prisma.inventoryItem.findUnique({ where: { id: itemId } });
    if (!item) {
      throw new AppError('Inventory item not found', 404);
    }

    const result = await req.prisma.$transaction(async (tx) => {
      const updatedItem = await tx.inventoryItem.update({
        where: { id: itemId },
        data: { quantity: { increment: quantity }, unitCost }
      });

      await tx.inventoryMovement.create({
        data: {
          itemId,
          type: 'PURCHASE',
          quantity,
          unitCost,
          totalCost: quantity * unitCost,
          notes,
          performedBy: req.user.id
        }
      });

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          action: 'PURCHASE_INVENTORY',
          entity: 'InventoryItem',
          entityId: itemId,
          newData: JSON.stringify({ quantity, unitCost }),
          ipAddress: req.ip,
          userAgent: req.get('User-Agent')
        }
      });

      return updatedItem;
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Record stock addition/adjustment (ADMIN only)
router.post('/:id/adjust', requireRole('ADMIN'), [
  body('quantity').isInt(), // Can be positive or negative
  body('unitCost').optional().isFloat({ min: 0 }),
  body('notes').optional().isString(),
  validate
], async (req, res, next) => {
  try {
    const { quantity, unitCost, notes } = req.body;
    const itemId = req.params.id;

    const item = await req.prisma.inventoryItem.findUnique({ where: { id: itemId } });
    if (!item) {
      throw new AppError('Inventory item not found', 404);
    }

    if (item.quantity + quantity < 0) {
      throw new AppError('Cannot reduce stock below zero', 400);
    }

    const cost = unitCost || item.unitCost;

    const result = await req.prisma.$transaction(async (tx) => {
      const updatedItem = await tx.inventoryItem.update({
        where: { id: itemId },
        data: { quantity: { increment: quantity } }
      });

      await tx.inventoryMovement.create({
        data: {
          itemId,
          type: quantity > 0 ? 'ADDITION' : 'ADJUSTMENT',
          quantity,
          unitCost: cost,
          totalCost: Math.abs(quantity) * cost,
          notes,
          performedBy: req.user.id
        }
      });

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          action: 'ADJUST_INVENTORY',
          entity: 'InventoryItem',
          entityId: itemId,
          newData: JSON.stringify({ quantity, unitCost: cost }),
          ipAddress: req.ip,
          userAgent: req.get('User-Agent')
        }
      });

      return updatedItem;
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Get inventory movements
router.get('/:id/movements', [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('type').optional().isIn(['PURCHASE', 'ADDITION', 'CONSUMPTION', 'ADJUSTMENT', 'RETURN']),
  validate
], async (req, res, next) => {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 50;
    const skip = (page - 1) * limit;

    const where = { itemId: req.params.id };
    if (req.query.type) where.type = req.query.type;

    const [movements, total] = await Promise.all([
      req.prisma.inventoryMovement.findMany({
        where,
        orderBy: { performedAt: 'desc' },
        skip,
        take: limit
      }),
      req.prisma.inventoryMovement.count({ where })
    ]);

    res.json({
      movements,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    next(error);
  }
});

// Delete/deactivate inventory item (ADMIN only)
router.delete('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const item = await req.prisma.inventoryItem.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { visitConsumables: true, movements: true } } }
    });

    if (!item) {
      throw new AppError('Inventory item not found', 404);
    }

    if (item._count.visitConsumables > 0 || item._count.movements > 0) {
      await req.prisma.inventoryItem.update({
        where: { id: req.params.id },
        data: { isActive: false }
      });

      return res.json({ message: 'Item deactivated (has history)' });
    }

    await req.prisma.inventoryItem.delete({ where: { id: req.params.id } });
    res.json({ message: 'Item deleted successfully' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;