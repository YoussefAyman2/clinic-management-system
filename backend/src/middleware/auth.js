const jwt = require('jsonwebtoken');

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await req.prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        doctor: true,
        reception: true
      }
    });

    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'User not found or inactive' });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ message: 'Invalid token' });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token expired' });
    }
    return res.status(500).json({ message: 'Authentication error' });
  }
};

const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Insufficient permissions' });
    }
    next();
  };
};

const requireOwnership = (resourceUserIdField = 'userId') => {
  return (req, res, next) => {
    // For doctor role, check if they own the resource
    if (req.user.role === 'DOCTOR') {
      const doctor = req.user.doctor;
      if (!doctor) {
        return res.status(403).json({ message: 'Doctor profile not found' });
      }
      // The actual ownership check will be done in the controller
      req.doctorId = doctor.id;
    }
    next();
  };
};

module.exports = { authMiddleware, requireRole, requireOwnership };