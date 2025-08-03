import session from 'express-session';
import connectPg from 'connect-pg-simple';
import type { Express, RequestHandler } from 'express';
import { storage } from './storage';

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: 'sessions',
  });
  
  return session({
    secret: process.env.SESSION_SECRET || 'your-secret-key-here',
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: false, // Set to true in production with HTTPS
      maxAge: sessionTtl,
    },
  });
}

export function setupAuth(app: Express) {
  app.set('trust proxy', 1);
  app.use(getSession());
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  const userId = (req.session as any)?.userId;
  
  if (!userId) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  const user = await storage.getUser(userId);
  if (!user) {
    return res.status(401).json({ message: 'User not found' });
  }

  (req as any).user = user;
  next();
};

export const optionalAuth: RequestHandler = async (req, res, next) => {
  const userId = (req.session as any)?.userId;
  
  if (userId) {
    const user = await storage.getUser(userId);
    if (user) {
      (req as any).user = user;
    }
  }
  
  next();
};