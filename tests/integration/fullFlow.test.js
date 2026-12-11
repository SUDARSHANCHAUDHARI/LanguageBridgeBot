/**
 * Full flow integration tests
 */

const { handleMessage } = require('../../src/bot/messageHandler');
const { client } = require('../../src/bot/webhook');

// Mock LINE client
jest.mock('../../src/bot/webhook', () => ({
  client: {
    replyMessage: jest.fn().mockResolvedValue({}),
  },
}));

// Mock translation service
jest.mock('../../src/services/translationService', () => ({
  detectLanguage: jest.fn().mockResolvedValue('en'),
  translateToMultiple: jest.fn().mockResolvedValue([
    { lang: 'th', text: 'สวัสดี', flag: '🇹🇭', name: 'Thai' },
  ]),
}));

// Mock database service
jest.mock('../../src/services/databaseService', () => ({
  getGroupConfig: jest.fn().mockResolvedValue({
    groupId: 'test123',
    languages: ['en', 'th'],
    isActive: true,
  }),
  saveGroupConfig: jest.fn().mockResolvedValue({}),
  incrementUsage: jest.fn().mockResolvedValue({}),
}));

// Mock usage service
jest.mock('../../src/services/usageService', () => ({
  checkUsageLimit: jest.fn().mockResolvedValue({
    withinLimit: true,
    limit: 20,
    used: 0,
    remaining: 20,
  }),
  trackUsage: jest.fn().mockResolvedValue({}),
}));

jest.mock('../../src/services/ocrService', () => ({
  handleImageMessage: jest.fn().mockResolvedValue(null),
}));

jest.mock('../../src/services/voiceService', () => ({
  handleVoiceMessage: jest.fn().mockResolvedValue(null),
}));

describe('Premium-only media', () => {
  const { getGroupConfig } = require('../../src/services/databaseService');
  const ocrService = require('../../src/services/ocrService');
  const voiceService = require('../../src/services/voiceService');

  const mediaEvent = (type) => ({
    type: 'message',
    message: { type, id: 'm1' },
    source: { groupId: 'G1', userId: 'U1', type: 'group' },
    replyToken: 'media_reply_token',
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each([
    ['image', ocrService.handleImageMessage],
    ['audio', voiceService.handleVoiceMessage],
  ])('free group %s gets the upgrade reply and no API call', async (type, processor) => {
    await handleMessage(mediaEvent(type), client);

    expect(processor).not.toHaveBeenCalled();
    expect(client.replyMessage).toHaveBeenCalledTimes(1);
    expect(client.replyMessage.mock.calls[0][1].text).toMatch(/Premium/);
  });

  it.each([
    ['image', ocrService.handleImageMessage],
    ['audio', voiceService.handleVoiceMessage],
  ])('premium group %s is processed', async (type, processor) => {
    getGroupConfig.mockResolvedValueOnce({ groupId: 'G1', languages: ['en', 'th'], isPremium: true });

    await handleMessage(mediaEvent(type), client);

    expect(processor).toHaveBeenCalled();
  });
});

describe('Full Flow Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should process message and send translation', async () => {
    const event = {
      type: 'message',
      message: { type: 'text', text: 'Hello' },
      source: { userId: 'U1234567890', type: 'user' },
      replyToken: 'test_reply_token',
    };

    await handleMessage(event, client);

    expect(client.replyMessage).toHaveBeenCalled();
    const callArgs = client.replyMessage.mock.calls[0];
    expect(callArgs[0]).toBe('test_reply_token');
    expect(callArgs[1].type).toBe('text');
  });

  it('should handle commands', async () => {
    const event = {
      type: 'message',
      message: { type: 'text', text: '/help' },
      source: { userId: 'U1234567890', type: 'user' },
      replyToken: 'test_reply_token',
    };

    await handleMessage(event, client);

    // Command should be handled (translation should not be called)
    expect(client.replyMessage).toHaveBeenCalled();
  });

  it('should not log message content or raw LINE ids', async () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const event = {
      type: 'message',
      message: { type: 'text', text: 'Private secret plan' },
      source: { userId: 'U1234567890', groupId: 'Cgroup987', type: 'group' },
      replyToken: 'test_reply_token',
    };

    await handleMessage(event, client);

    const logged = logSpy.mock.calls.flat().map(String).join('\n');
    logSpy.mockRestore();
    expect(logged).toContain('Received text message');
    expect(logged).not.toContain('Private secret plan');
    expect(logged).not.toContain('U1234567890');
    expect(logged).not.toContain('Cgroup987');
  });
});
