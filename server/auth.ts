import session from 'express-session';
import connectPg from 'connect-pg-simple';
import type { Express, RequestHandler } from 'express';
import { storage } from './storage';

export function getSession() {
  // Remove automatic session expiration - sessions persist indefinitely
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: 365 * 24 * 60 * 60 * 1000, // 1 year - effectively no expiration
    tableName: 'sessions',
  });
  
  return session({
    secret: process.env.SESSION_SECRET || 'ultra-secure-monad-transfer-key-2024',
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    name: 'monad_sid',
    cookie: {
      httpOnly: true,
      secure: false, // Set to true in production with HTTPS
      maxAge: 365 * 24 * 60 * 60 * 1000, // 1 year - effectively no expiration
      sameSite: 'lax',
      path: '/'
    },
    rolling: false // Disable rolling sessions to prevent auto expiration
  });
}

export function setupAuth(app: Express) {
  app.set('trust proxy', 1);
  
  // Add CORS headers to allow credentials
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Credentials', 'true');
    res.header('Access-Control-Allow-Origin', req.headers.origin);
    res.header('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, Content-Length, X-Requested-With');
    
    if (req.method === 'OPTIONS') {
      res.sendStatus(200);
    } else {
      next();
    }
  });
  
  app.use(getSession());
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  const userId = (req.session as any)?.userId;
  console.log('Auth check - Session ID:', req.sessionID, 'User ID:', userId);
  
  if (!userId) {
    console.log('No userId in session, returning 401');
    return res.status(401).json({ message: 'Authentication required' });
  }

  const user = await storage.getUser(userId);
  if (!user) {
    console.log('User not found for ID:', userId);
    return res.status(401).json({ message: 'User not found' });
  }

  console.log('Auth successful for user:', user.username);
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