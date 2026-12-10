// Script to clear all database data except admin user
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function clearData() {
  try {
    // Find admin user
    const admin = await prisma.user.findFirst({
      where: { role: 'ADMIN' },
      include: { doctor: true, reception: true }
    });

    if (!admin) {
      console.log('No admin user found!');
      return;
    }

    console.log(`Found admin: ${admin.email} (${admin.fullName})`);
    console.log('Clearing all data except admin user...');

    // Delete in order respecting foreign key constraints
    // First delete child records, then parent records

    // Commission transactions (references Doctor)
    await prisma.doctorCommissionTransaction.deleteMany({});
    console.log('Cleared DoctorCommissionTransaction');

    // Commission history (references Doctor, Visit)
    await prisma.doctorCommissionHistory.deleteMany({});
    console.log('Cleared DoctorCommissionHistory');

    // Visit consumables (references Visit, Patient, InventoryItem)
    await prisma.visitConsumable.deleteMany({});
    console.log('Cleared VisitConsumable');

    // Payments (references Patient, Visit)
    await prisma.payment.deleteMany({});
    console.log('Cleared Payment');

    // Visit services (references Visit, Service)
    await prisma.visitService.deleteMany({});
    console.log('Cleared VisitService');

    // Visits (references Patient, Doctor, Reception)
    await prisma.visit.deleteMany({});
    console.log('Cleared Visit');

    // Inventory movements (references InventoryItem)
    await prisma.inventoryMovement.deleteMany({});
    console.log('Cleared InventoryMovement');

    // Inventory items
    await prisma.inventoryItem.deleteMany({});
    console.log('Cleared InventoryItem');

    // Doctor commission transactions (already done)
    // Commission history (already done)

    // Notifications (references User)
    await prisma.notification.deleteMany({});
    console.log('Cleared Notification');

    // Audit logs (references User)
    await prisma.auditLog.deleteMany({});
    console.log('Cleared AuditLog');

    // Expenses (references User)
    await prisma.expense.deleteMany({});
    console.log('Cleared Expense');

    // Clinic settings
    await prisma.clinicSetting.deleteMany({});
    console.log('Cleared ClinicSetting');

    // Patients
    await prisma.patient.deleteMany({});
    console.log('Cleared Patient');

    // Services
    await prisma.service.deleteMany({});
    console.log('Cleared Service');

    // Doctors (except admin's doctor if exists)
    if (admin.doctor) {
      await prisma.doctor.deleteMany({
        where: { id: { not: admin.doctor.id } }
      });
    } else {
      await prisma.doctor.deleteMany({});
    }
    console.log('Cleared Doctor (except admin)');

    // Receptions (except admin's reception if exists)
    if (admin.reception) {
      await prisma.reception.deleteMany({
        where: { id: { not: admin.reception.id } }
      });
    } else {
      await prisma.reception.deleteMany({});
    }
    console.log('Cleared Reception (except admin)');

    // User preferences (except admin)
    await prisma.userPreference.deleteMany({
      where: { userId: { not: admin.id } }
    });
    console.log('Cleared UserPreference (except admin)');

    // Users (except admin)
    await prisma.user.deleteMany({
      where: { id: { not: admin.id } }
    });
    console.log('Cleared User (except admin)');

    console.log('\n✅ Database cleared successfully!');
    console.log(`Admin user preserved: ${admin.email}`);

  } catch (error) {
    console.error('Error clearing data:', error);
  } finally {
    await prisma.$disconnect();
  }
}

clearData();