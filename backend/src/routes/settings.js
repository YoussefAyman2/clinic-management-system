const express = require('express');
const { body, validationResult } = require('express-validator');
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

// Get user preferences
router.get('/preferences', async (req, res, next) => {
  try {
    const preferences = await req.prisma.userPreference.findUnique({
      where: { userId: req.user.id }
    });

    if (!preferences) {
      // Return defaults
      return res.json({
        language: 'en',
        timezone: 'Africa/Cairo',
        dateFormat: 'DD/MM/YYYY',
        currency: 'EGP',
        notifications: true,
        emailNotifications: false
      });
    }

    res.json(preferences);
  } catch (error) {
    next(error);
  }
});

// Update user preferences
router.put('/preferences', [
  body('language').optional().isIn(['en', 'ar']),
  body('timezone').optional().isString(),
  body('dateFormat').optional().isString(),
  body('currency').optional().isString(),
  body('notifications').optional().isBoolean(),
  body('emailNotifications').optional().isBoolean(),
  validate
], async (req, res, next) => {
  try {
    const { language, timezone, dateFormat, currency, notifications, emailNotifications } = req.body;

    const preferences = await req.prisma.userPreference.upsert({
      where: { userId: req.user.id },
      update: { language, timezone, dateFormat, currency, notifications, emailNotifications },
      create: {
        userId: req.user.id,
        language: language || 'en',
        timezone: timezone || 'Africa/Cairo',
        dateFormat: dateFormat || 'DD/MM/YYYY',
        currency: currency || 'EGP',
        notifications: notifications !== undefined ? notifications : true,
        emailNotifications: emailNotifications !== undefined ? emailNotifications : false
      }
    });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'UPDATE_PREFERENCES',
        entity: 'UserPreference',
        entityId: preferences.id,
        newData: JSON.stringify({ language, timezone, dateFormat, currency, notifications, emailNotifications }),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.json(preferences);
  } catch (error) {
    next(error);
  }
});

// Get clinic settings (ADMIN only)
router.get('/clinic', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const settings = await req.prisma.clinicSetting.findFirst();

    if (!settings) {
      return res.json({
        name: 'Al-Amal Dental Clinic',
        nameAr: 'عيادة الأمل لطب الأسنان',
        address: '',
        addressAr: '',
        phone: '',
        email: '',
        taxNumber: '',
        licenseNumber: ''
      });
    }

    res.json(settings);
  } catch (error) {
    next(error);
  }
});

// Update clinic settings (ADMIN only)
router.put('/clinic', requireRole('ADMIN'), [
  body('name').optional().notEmpty().trim(),
  body('nameAr').optional({ checkFalsy: true }).isString(),
  body('address').optional({ checkFalsy: true }).isString(),
  body('addressAr').optional({ checkFalsy: true }).isString(),
  body('phone').optional({ checkFalsy: true }).isString(),
  body('email').optional({ checkFalsy: true }).isEmail(),
  body('taxNumber').optional({ checkFalsy: true }).isString(),
  body('licenseNumber').optional({ checkFalsy: true }).isString(),
  validate
], async (req, res, next) => {
  try {
    const { name, nameAr, address, addressAr, phone, email, taxNumber, licenseNumber } = req.body;

    const settings = await req.prisma.clinicSetting.upsert({
      where: { id: 'default' },
      update: { name, nameAr, address, addressAr, phone, email, taxNumber, licenseNumber },
      create: {
        id: 'default',
        name: name || 'Al-Amal Dental Clinic',
        nameAr: nameAr || 'عيادة الأمل لطب الأسنان',
        address,
        addressAr,
        phone,
        email,
        taxNumber,
        licenseNumber
      }
    });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'UPDATE_CLINIC_SETTINGS',
        entity: 'ClinicSetting',
        entityId: settings.id,
        newData: JSON.stringify({ name, nameAr, address, addressAr, phone, email, taxNumber, licenseNumber }),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.json(settings);
  } catch (error) {
    next(error);
  }
});

// Update user profile
router.put('/users/profile', [
  body('fullName').optional().notEmpty().trim(),
  body('phone').optional().isString(),
  validate
], async (req, res, next) => {
  try {
    const { fullName, phone } = req.body;

    const user = await req.prisma.user.update({
      where: { id: req.user.id },
      data: { fullName, phone },
      select: { id: true, fullName: true, email: true, phone: true, role: true, isActive: true, createdAt: true }
    });

    await req.prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'UPDATE_PROFILE',
        entity: 'User',
        entityId: user.id,
        newData: JSON.stringify({ fullName, phone }),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.json(user);
  } catch (error) {
    next(error);
  }
});

module.exports = router;