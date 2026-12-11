/**
 * Integration tests for database service
 * Note: These tests require a test MongoDB instance
 */

const {
  connectDatabase,
  getGroupConfig,
  saveGroupConfig,
  incrementUsage,
  incrementDailyUsage,
  getGroupStats,
  closeDatabase,
} = require('../../src/services/databaseService');

describe('Database Integration', () => {
  const shouldRunDatabaseTests = process.env.RUN_DATABASE_TESTS === 'true';
  const testGroupId = `test_${Date.now()}`;

  beforeAll(async () => {
    if (shouldRunDatabaseTests) {
      await connectDatabase();
    }
  });

  afterAll(async () => {
    await closeDatabase();
  });

  it('should save and retrieve group config', async () => {
    if (!shouldRunDatabaseTests) {
      console.log('Skipping database test - no test database configured');
      return;
    }

    const languages = ['en', 'th'];
    await saveGroupConfig(testGroupId, languages, {
      groupName: 'Test Group',
    });

    const config = await getGroupConfig(testGroupId);
    expect(config).toBeTruthy();
    expect(config.languages).toEqual(languages);
  });

  it('should increment usage statistics', async () => {
    if (!shouldRunDatabaseTests) {
      return;
    }

    await incrementUsage(testGroupId, 100);
    const stats = await getGroupStats(testGroupId);
    expect(stats.messageCount).toBeGreaterThan(0);
  });

  it('should count daily usage and reset it on a new date', async () => {
    if (!shouldRunDatabaseTests) {
      return;
    }

    await incrementDailyUsage(testGroupId, 10, '2000-01-01');
    await incrementDailyUsage(testGroupId, 5, '2000-01-01');
    let config = await getGroupConfig(testGroupId);
    expect(config).toMatchObject({ dailyUsageDate: '2000-01-01', dailyMessageCount: 2, dailyCharacterCount: 15 });

    await incrementDailyUsage(testGroupId, 7, '2000-01-02');
    config = await getGroupConfig(testGroupId);
    expect(config).toMatchObject({ dailyUsageDate: '2000-01-02', dailyMessageCount: 1, dailyCharacterCount: 7 });
  });
});
