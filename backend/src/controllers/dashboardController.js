import * as dashboardService from '../services/dashboardService.js';

export async function summary(req, res) {
  res.json({ data: await dashboardService.summary() });
}
