const express = require('express');
const { requireRole } = require('../middleware/auth');
const router = express.Router();

// Export entire database as JSON backup
router.get('/export', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const [
      users,
      doctors,
      receptions,
      patients,
      services,
      visits,
      visitServices,
      inventoryItems,
      inventoryMovements,
      visitConsumables,
      payments,
      doctorCommissionHistories,
      doctorCommissionTransactions,
      expenses,
      auditLogs,
      userPreferences,
      notifications,
      clinicSettings
    ] = await Promise.all([
      req.prisma.user.findMany(),
      req.prisma.doctor.findMany(),
      req.prisma.reception.findMany(),
      req.prisma.patient.findMany(),
      req.prisma.service.findMany(),
      req.prisma.visit.findMany(),
      req.prisma.visitService.findMany(),
      req.prisma.inventoryItem.findMany(),
      req.prisma.inventoryMovement.findMany(),
      req.prisma.visitConsumable.findMany(),
      req.prisma.payment.findMany(),
      req.prisma.doctorCommissionHistory.findMany(),
      req.prisma.doctorCommissionTransaction.findMany(),
      req.prisma.expense.findMany(),
      req.prisma.auditLog.findMany(),
      req.prisma.userPreference.findMany(),
      req.prisma.notification.findMany(),
      req.prisma.clinicSetting.findMany()
    ]);

    const backupData = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      exportedBy: req.user.email,
      data: {
        users,
        doctors,
        receptions,
        patients,
        services,
        visits,
        visitServices,
        inventoryItems,
        inventoryMovements,
        visitConsumables,
        payments,
        doctorCommissionHistories,
        doctorCommissionTransactions,
        expenses,
        auditLogs,
        userPreferences,
        notifications,
        clinicSettings
      }
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename=clinic-backup-${Date.now()}.json`);
    res.json(backupData);
  } catch (error) {
    next(error);
  }
});

// Import backup JSON and restore database
router.post('/import', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const backupData = req.body;

    if (!backupData || !backupData.data) {
      return res.status(400).json({ message: 'Invalid backup file format' });
    }

    const { data } = backupData;

    // Preserve current admin user to prevent lockout
    const currentAdminId = req.user.id;

    await req.prisma.$transaction(async (tx) => {
      // Delete existing records in dependency order
      await tx.doctorCommissionTransaction.deleteMany({});
      await tx.doctorCommissionHistory.deleteMany({});
      await tx.visitConsumable.deleteMany({});
      await tx.payment.deleteMany({});
      await tx.visitService.deleteMany({});
      await tx.visit.deleteMany({});
      await tx.inventoryMovement.deleteMany({});
      await tx.inventoryItem.deleteMany({});
      await tx.notification.deleteMany({});
      await tx.auditLog.deleteMany({});
      await tx.expense.deleteMany({});
      await tx.clinicSetting.deleteMany({});
      await tx.patient.deleteMany({});
      await tx.service.deleteMany({});
      await tx.doctor.deleteMany({});
      await tx.reception.deleteMany({});
      await tx.userPreference.deleteMany({});
      await tx.user.deleteMany({ where: { id: { not: currentAdminId } } });

      // Restore data in relational order
      if (data.users?.length) {
        for (const u of data.users) {
          if (u.id === currentAdminId) continue; // Keep active admin
          await tx.user.create({
            data: {
              ...u,
              createdAt: new Date(u.createdAt),
              updatedAt: new Date(u.updatedAt)
            }
          });
        }
      }

      if (data.doctors?.length) {
        for (const d of data.doctors) {
          await tx.doctor.create({
            data: {
              ...d,
              hireDate: new Date(d.hireDate),
              createdAt: new Date(d.createdAt),
              updatedAt: new Date(d.updatedAt)
            }
          });
        }
      }

      if (data.receptions?.length) {
        for (const r of data.receptions) {
          await tx.reception.create({
            data: {
              ...r,
              hireDate: new Date(r.hireDate),
              createdAt: new Date(r.createdAt),
              updatedAt: new Date(r.updatedAt)
            }
          });
        }
      }

      if (data.patients?.length) {
        for (const p of data.patients) {
          await tx.patient.create({
            data: {
              ...p,
              dateOfBirth: p.dateOfBirth ? new Date(p.dateOfBirth) : null,
              registeredAt: new Date(p.registeredAt),
              createdAt: new Date(p.createdAt),
              updatedAt: new Date(p.updatedAt)
            }
          });
        }
      }

      if (data.services?.length) {
        for (const s of data.services) {
          await tx.service.create({
            data: {
              ...s,
              createdAt: new Date(s.createdAt),
              updatedAt: new Date(s.updatedAt)
            }
          });
        }
      }

      if (data.visits?.length) {
        for (const v of data.visits) {
          await tx.visit.create({
            data: {
              ...v,
              visitDate: new Date(v.visitDate),
              createdAt: new Date(v.createdAt),
              updatedAt: new Date(v.updatedAt)
            }
          });
        }
      }

      if (data.visitServices?.length) {
        for (const vs of data.visitServices) {
          await tx.visitService.create({
            data: {
              ...vs,
              createdAt: new Date(vs.createdAt)
            }
          });
        }
      }

      if (data.inventoryItems?.length) {
        for (const item of data.inventoryItems) {
          await tx.inventoryItem.create({
            data: {
              ...item,
              expirationDate: item.expirationDate ? new Date(item.expirationDate) : null,
              createdAt: new Date(item.createdAt),
              updatedAt: new Date(item.updatedAt)
            }
          });
        }
      }

      if (data.inventoryMovements?.length) {
        for (const m of data.inventoryMovements) {
          await tx.inventoryMovement.create({
            data: {
              ...m,
              performedAt: new Date(m.performedAt)
            }
          });
        }
      }

      if (data.visitConsumables?.length) {
        for (const vc of data.visitConsumables) {
          await tx.visitConsumable.create({
            data: {
              ...vc,
              recordedAt: new Date(vc.recordedAt)
            }
          });
        }
      }

      if (data.payments?.length) {
        for (const pay of data.payments) {
          await tx.payment.create({
            data: {
              ...pay,
              receivedAt: new Date(pay.receivedAt),
              createdAt: new Date(pay.createdAt)
            }
          });
        }
      }

      if (data.expenses?.length) {
        for (const exp of data.expenses) {
          await tx.expense.create({
            data: {
              ...exp,
              date: new Date(exp.date),
              createdAt: new Date(exp.createdAt),
              updatedAt: new Date(exp.updatedAt)
            }
          });
        }
      }

      if (data.clinicSettings?.length) {
        for (const cs of data.clinicSettings) {
          await tx.clinicSetting.create({
            data: {
              ...cs,
              createdAt: new Date(cs.createdAt),
              updatedAt: new Date(cs.updatedAt)
            }
          });
        }
      }
    });

    res.json({ message: 'Database restored successfully' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;