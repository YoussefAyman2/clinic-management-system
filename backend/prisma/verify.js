// Verify admin user is preserved
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, include: { doctor: true, reception: true } });
  console.log('Admin:', admin ? admin.email : 'none');
  const users = await prisma.user.findMany({ select: { email: true, role: true } });
  console.log('All users:', users);
  const doctors = await prisma.doctor.findMany({ select: { id: true, userId: true } });
  console.log('Doctors:', doctors);
  await prisma.$disconnect();
}

check();