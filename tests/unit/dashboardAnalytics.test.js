/**
 * Analytics dashboard: /performance used a non-existent getHealthStatus and always returned 500
 */

const express = require('express');
const request = require('supertest');

jest.mock('../../src/services/analyticsService', () => ({
  getAnalytics: jest.fn().mockResolvedValue({ avgResponseTime: 12 }),
}));
jest.mock('../../src/services/monitoringService', () => ({
  checkHealth: jest.fn().mockResolvedValue({ status: 'healthy' }),
}));

const analyticsRouter = require('../../src/dashboard/analytics');

const app = express();
app.use('/dashboard/analytics', analyticsRouter);

describe('analytics dashboard /performance', () => {
  it('returns system health instead of a 500', async () => {
    const response = await request(app)
      .get('/dashboard/analytics/performance')
      .set('Authorization', 'test_dashboard_secret');

    expect(response.status).toBe(200);
    expect(response.body.performance.avgResponseTime).toBe(12);
    expect(response.body.performance.systemHealth).toEqual({ status: 'healthy' });
  });
});
