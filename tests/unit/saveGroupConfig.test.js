/**
 * saveGroupConfig must only overwrite the fields it is asked to change
 */

// Minimal in-memory stand-in for the groups collection: applies $set / $setOnInsert with upsert
const docs = new Map();
const mockGroups = {
  createIndex: jest.fn(),
  findOne: jest.fn(async ({ groupId }) => docs.get(groupId) || null),
  findOneAndUpdate: jest.fn(async ({ groupId }, update, options = {}) => {
    const existing = docs.get(groupId);
    if (!existing && !options.upsert) return null;
    const doc = existing
      ? { ...existing, ...update.$set }
      : { groupId, ...update.$setOnInsert, ...update.$set };
    docs.set(groupId, doc);
    return doc;
  }),
};

jest.mock('mongodb', () => ({
  MongoClient: jest.fn().mockImplementation(() => ({
    connect: jest.fn(),
    db: () => ({ collection: () => mockGroups }),
    close: jest.fn(),
  })),
}));

const { connectDatabase, saveGroupConfig, getGroupConfig } = require('../../src/services/databaseService');

beforeAll(async () => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  await connectDatabase();
});

beforeEach(() => docs.clear());

describe('saveGroupConfig', () => {
  it('creates a new group with default counters and premium off', async () => {
    const saved = await saveGroupConfig('g1', ['en', 'th'], { groupName: 'Team' });

    expect(saved).toMatchObject({
      groupId: 'g1',
      groupName: 'Team',
      languages: ['en', 'th'],
      mode: 'bilingual',
      isActive: true,
      isPremium: false,
      messageCount: 0,
      characterCount: 0,
    });
    expect(saved.createdAt).toBeInstanceOf(Date);
  });

  it('keeps premium, counters and createdAt when languages change', async () => {
    const createdAt = new Date('2026-01-01T00:00:00Z');
    docs.set('g1', {
      groupId: 'g1',
      groupName: 'Team',
      languages: ['en', 'th'],
      isPremium: true,
      messageCount: 42,
      characterCount: 900,
      createdAt,
    });

    await saveGroupConfig('g1', ['en', 'th', 'ja'], { groupName: 'Team' });

    expect(await getGroupConfig('g1')).toMatchObject({
      languages: ['en', 'th', 'ja'],
      mode: 'multilingual',
      isPremium: true,
      messageCount: 42,
      characterCount: 900,
      createdAt,
    });
  });

  it('persists Stripe ids passed on upgrade without touching the group name', async () => {
    docs.set('g1', { groupId: 'g1', groupName: 'Team', languages: ['en', 'th'], isPremium: false, messageCount: 5 });

    await saveGroupConfig('g1', ['en', 'th'], {
      isPremium: true,
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: 'sub_456',
    });

    expect(await getGroupConfig('g1')).toMatchObject({
      groupName: 'Team',
      isPremium: true,
      messageCount: 5,
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: 'sub_456',
    });
  });
});
