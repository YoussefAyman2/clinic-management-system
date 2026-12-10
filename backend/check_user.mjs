import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const passwordHash = await bcrypt.hash('admin123', 12);
await prisma.user.update({
  where: { email: 'admin@clinic.com' },
  data: { passwordHash }
});
const updatedUser = await prisma.user.findUnique({
  where: { email: 'admin@clinic.com' }
});
const isValid = await bcrypt.compare('admin123', updatedUser.passwordHash);
console.log('Admin password reset to admin123. Verified:', isValid);