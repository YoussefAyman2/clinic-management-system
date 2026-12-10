require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { PrismaClient } = require('@prisma/client');
const { convertPatientIds } = require('./prisma/convert-patient-ids');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const patientRoutes = require('./routes/patients');
const visitRoutes = require('./routes/visits');
const serviceRoutes = require('./routes/services');
const inventoryRoutes = require('./routes/inventory');
const commissionRoutes = require('./routes/commissions');
const expenseRoutes = require('./routes/expenses');
const reportRoutes = require('./routes/reports');
const dashboardRoutes = require('./routes/dashboard');
const auditRoutes = require('./routes/audit');
const settingsRoutes = require('./routes/settings');
const notificationRoutes = require('./routes/notifications');
const backupRoutes = require('./routes/backup');

const { errorHandler } = require('./middleware/errorHandler');
const { authMiddleware } = require('./middleware/auth');

const app = express();
const prisma = new PrismaClient();

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(morgan('dev'));

// Make prisma available globally
app.use((req, res, next) => {
  req.prisma = prisma;
  next();
});

// Public routes
app.use('/api/auth', authRoutes);

// Protected routes
app.use('/api/users', authMiddleware, userRoutes);
app.use('/api/patients', authMiddleware, patientRoutes);
app.use('/api/visits', authMiddleware, visitRoutes);
app.use('/api/services', authMiddleware, serviceRoutes);
app.use('/api/inventory', authMiddleware, inventoryRoutes);
app.use('/api/commissions', authMiddleware, commissionRoutes);
app.use('/api/expenses', authMiddleware, expenseRoutes);
app.use('/api/reports', authMiddleware, reportRoutes);
app.use('/api/dashboard', authMiddleware, dashboardRoutes);
app.use('/api/audit', authMiddleware, auditRoutes);
app.use('/api/settings', authMiddleware, settingsRoutes);
app.use('/api/notifications', authMiddleware, notificationRoutes);
app.use('/api/backup', authMiddleware, backupRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handling
app.use(errorHandler);

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  // Convert patientId to sequential integers if needed (idempotent migration)
  try {
    await convertPatientIds();
  } catch (err) {
    console.error('Patient ID conversion failed:', err.message);
  }
});

module.exports = { app, prisma };