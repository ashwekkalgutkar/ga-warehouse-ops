import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AuthError } from '../errors/AppError.js';
import * as users from '../repositories/userRepository.js';

const publicProfile = ({ id, name, email, role, createdAt }) => ({
  id, name, email, role, createdAt
});

export async function register({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, 12);
  return users.insertUser({ name, email: email.toLowerCase(), passwordHash });
}

export async function login({ email, password }) {
  const user = await users.findUserByEmail(email);
  const validPassword = user && await bcrypt.compare(password, user.passwordHash);
  if (!validPassword) throw new AuthError('Email or password is incorrect');
  const token = jwt.sign(
    { sub: String(user.id), role: user.role, name: user.name },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
  return { token, user: publicProfile(user) };
}

export async function getCurrentUser(id) {
  const user = await users.findUserById(id);
  if (!user) throw new AuthError('Account no longer exists');
  return user;
}
