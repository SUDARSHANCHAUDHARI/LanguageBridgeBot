/**
 * Free tier daily usage limit
 */

jest.mock('../../src/services/databaseService', () => ({
  getGroupConfig: jest.fn(),
  incrementUsage: jest.fn().mockResolvedValue(),
  incrementDailyUsage: jest.fn().mockResolvedValue(),
}));

const db = require('../../src/services/databaseService');
const { checkUsageLimit, trackUsage } = require('../../src/services/usageService');
const { DEFAULT_SETTINGS } = require('../../src/config/constants');

const today = new Date().toISOString().split('T')[0];
const limit = DEFAULT_SETTINGS.FREE_TIER_DAILY_LIMIT;

beforeEach(() => jest.clearAllMocks());

describe('checkUsageLimit', () => {
  it('blocks a free group that used the full limit today', async () => {
    db.getGroupConfig.mockResolvedValue({ groupId: 'g', dailyUsageDate: today, dailyMessageCount: limit });

    const result = await checkUsageLimit('g');

    expect(result).toMatchObject({ withinLimit: false, used: limit, remaining: 0 });
  });

  it('ignores counters from a previous day', async () => {
    db.getGroupConfig.mockResolvedValue({ groupId: 'g', dailyUsageDate: '2000-01-01', dailyMessageCount: limit });

    const result = await checkUsageLimit('g');

    expect(result).toMatchObject({ withinLimit: true, used: 0, remaining: limit });
  });
});

describe('trackUsage', () => {
  it('increments the daily counter for a free group under the limit', async () => {
    db.getGroupConfig.mockResolvedValue({ groupId: 'g', dailyUsageDate: today, dailyMessageCount: 3 });

    await trackUsage('g', 42);

    expect(db.incrementDailyUsage).toHaveBeenCalledWith('g', 42, today);
  });

  it('rejects a free group at the limit without counting it', async () => {
    db.getGroupConfig.mockResolvedValue({ groupId: 'g', dailyUsageDate: today, dailyMessageCount: limit });

    await expect(trackUsage('g', 10)).rejects.toThrow('Daily usage limit reached');
    expect(db.incrementDailyUsage).not.toHaveBeenCalled();
  });
});
