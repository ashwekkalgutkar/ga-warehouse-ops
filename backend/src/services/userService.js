import { withTransaction } from '../db/pool.js';
import { ConflictError, NotFoundError } from '../errors/AppError.js';
import * as users from '../repositories/userRepository.js';

export async function changeRole(id, role) {
  return withTransaction(async (client) => {
    const admins = await users.lockAdministrators(client);
    if (role !== 'ADMIN' && admins.rows.length === 1 && String(admins.rows[0].id) === String(id)) {
      throw new ConflictError('The last administrator cannot be demoted');
    }
    const updated = await users.updateUserRole(id, role, client);
    if (!updated) throw new NotFoundError('User not found');
    return updated;
  });
}
