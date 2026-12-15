import * as userService from '../services/userService.js';

export async function changeRole(req, res) {
  const { id } = req.validated.params;
  const { role } = req.validated.body;
  res.json({ data: await userService.changeRole(id, role) });
}
