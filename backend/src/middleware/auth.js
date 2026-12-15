import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AuthError, ForbiddenError } from '../errors/AppError.js';
import { findUserById } from '../repositories/userRepository.js';

export async function authenticate(req, res, next) {
  const token = req.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return next(new AuthError());
  let claims;
  try {
    claims = jwt.verify(token, env.JWT_SECRET);
  } catch {
    return next(new AuthError('Invalid or expired token'));
  }
  try {
    const user = await findUserById(claims.sub);
    if (!user) return next(new AuthError('Account no longer exists'));
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ForbiddenError('This action requires an administrator'));
    }
    return next();
  };
}
