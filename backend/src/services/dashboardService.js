import { getDashboardSummary } from '../repositories/dashboardRepository.js';

export async function summary() {
  return getDashboardSummary();
}
