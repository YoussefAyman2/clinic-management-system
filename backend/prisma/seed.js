const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Create admin user
  const adminEmail = 'admin@clinic.com';
  const adminPassword = 'admin123';

  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });

  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);

    const admin = await prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash,
        fullName: ' Youssef Ayman (System Administrator)',
        role: 'ADMIN',
        phone: '+201228216674',
        isActive: true
      }
    });

    console.log('✅ Admin user created:', admin.email);
    console.log('   Password:', adminPassword);
  } else {
    console.log('ℹ️ Admin user already exists');
  }

  // Create reception user
  const receptionEmail = 'reception@clinic.com';
  const receptionPassword = 'reception123';

  const existingReception = await prisma.user.findUnique({ where: { email: receptionEmail } });

  if (!existingReception) {
    const passwordHash = await bcrypt.hash(receptionPassword, 12);

    const reception = await prisma.user.create({
      data: {
        email: receptionEmail,
        passwordHash,
        fullName: 'Reception User',
        role: 'RECEPTION',
        phone: '+201228216675',
        isActive: true
      }
    });

    console.log('✅ Reception user created:', reception.email);
    console.log('   Password:', receptionPassword);
  }

  // Create sample services
  const services = [
    { name: 'General Consultation', nameAr: 'استشارة عامة', price: 150, description: 'General medical consultation' },
    { name: 'Dental Checkup', nameAr: 'فحص أسنان', price: 200, description: 'Routine dental examination' },
    { name: 'Teeth Cleaning', nameAr: 'تنظيف أسنان', price: 300, description: 'Professional teeth cleaning' },
    { name: 'Tooth Extraction', nameAr: 'خلع سن', price: 500, description: 'Simple tooth extraction' },
    { name: 'Root Canal Treatment', nameAr: 'علاج عصب', price: 1200, description: 'Root canal therapy' },
    { name: 'Dental Filling', nameAr: 'حشو سن', price: 350, description: 'Composite filling' },
    { name: 'Crown Installation', nameAr: 'تركيب تاج', price: 1500, description: 'Dental crown placement' },
    { name: 'X-Ray', nameAr: 'أشعة سينية', price: 100, description: 'Dental X-ray imaging' }
  ];

  for (const service of services) {
    const existing = await prisma.service.findFirst({ where: { name: service.name } });
    if (!existing) {
      await prisma.service.create({ data: service });
      console.log('✅ Service created:', service.name);
    }
  }

  // Create sample inventory items
  const inventoryItems = [
    { name: 'Disposable Gloves', nameAr: 'قفازات طبية', sku: 'GLV-001', quantity: 500, unit: 'box', unitCost: 25, minStockLevel: 50 },
    { name: 'Face Masks', nameAr: 'كمامات طبية', sku: 'MSK-001', quantity: 1000, unit: 'box', unitCost: 15, minStockLevel: 100 },
    { name: 'Dental Anesthetic', nameAr: 'مخدر أسنان', sku: 'ANE-001', quantity: 50, unit: 'vial', unitCost: 45, minStockLevel: 10 },
    { name: 'Composite Filling Material', nameAr: 'مادة حشو', sku: 'FIL-001', quantity: 30, unit: 'syringe', unitCost: 80, minStockLevel: 5 },
    { name: 'Dental Cotton Rolls', nameAr: 'لفافات قطن', sku: 'CTN-001', quantity: 200, unit: 'pack', unitCost: 12, minStockLevel: 20 },
    { name: 'Sterilization Pouches', nameAr: 'أكياس تعقيم', sku: 'STL-001', quantity: 150, unit: 'pack', unitCost: 35, minStockLevel: 20 },
    { name: 'Dental Impression Material', nameAr: 'مادة طبع', sku: 'IMP-001', quantity: 25, unit: 'cartridge', unitCost: 120, minStockLevel: 5 },
    { name: 'Sutures', nameAr: 'خيوط جراحية', sku: 'SUT-001', quantity: 40, unit: 'pack', unitCost: 60, minStockLevel: 10 }
  ];

  for (const item of inventoryItems) {
    const existing = await prisma.inventoryItem.findUnique({ where: { sku: item.sku } });
    if (!existing) {
      await prisma.inventoryItem.create({ data: item });
      console.log('✅ Inventory item created:', item.name);
    }
  }

  // Create expense categories
  const expenseCategories = [
    'Rent', 'Utilities', 'Salaries', 'Medical Supplies', 'Equipment Maintenance',
    'Marketing', 'Insurance', 'Licenses', 'Cleaning', 'Other'
  ];

  console.log('✅ Seed completed successfully!');
  console.log('');
  console.log('📋 Default Login Credentials:');
  console.log('   Email: admin@clinic.com');
  console.log('   Password: admin123');
  console.log('   Email: reception@clinic.com');
  console.log('   Password: reception123');
  console.log('');
  console.log('⚠️  Please change the default password after first login!');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });