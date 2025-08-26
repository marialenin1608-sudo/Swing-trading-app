import jwt from 'jsonwebtoken';
import { db } from '../config/database.js';
import { eq } from 'drizzle-orm';
import { users } from '../models/schema.js';

export const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Token de acceso requerido' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await db.select().from(users).where(eq(users.id, decoded.userId));
    
    if (!user) {
      return res.status(403).json({ error: 'Usuario no válido' });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(403).json({ error: 'Token inválido' });
  }
};

export const requireAdmin = (req, res, next) => {
  if (!req.user.isAdmin) {
    return res.status(403).json({ error: 'Se requieren privilegios de administrador' });
  }
  next();
};