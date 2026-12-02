import assert from 'node:assert/strict';
import { test } from 'node:test';
import { selectStudioTopic } from '../src/studio-chat.js';
import { studioGuideReply, studioGuideTopic } from '../../shared/studio-chat.js';

test('The built-in chat routes visitor questions and short follow-ups to published pages', () => {
  assert.equal(studioGuideTopic('How do I apply for an audition?'), 'casting');
  assert.equal(studioGuideTopic('What are the requirements?', 'casting'), 'casting');
  assert.equal(studioGuideTopic('Where can I find artists?'), 'talent');
  assert.equal(studioGuideTopic('Can you help me shoot in India?'), 'india');
  assert.equal(studioGuideTopic('What is the weather tomorrow?', 'casting'), '');
  assert.deepEqual(studioGuideReply('casting').links, [['Casting Calls', '/produce/casting/#casting-calls']]);
});

test('AI routing accepts only configured topic IDs and recovers from provider errors', async () => {
  const env = { STUDIO_CHAT_OPENAI_API_KEY: 'sample-key' };
  const reply = topic => ({ ok: true, json: async () => ({ output: [{ content: [{ type: 'output_text', text: JSON.stringify({ topic }) }] }] }) });
  const fromModel = await selectStudioTopic('Where do I send my reel?', '', env, async (url, request) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    const body = JSON.parse(request.body);
    assert.equal(body.store, false);
    assert.equal(body.text.format.strict, true);
    return reply('casting');
  });
  assert.equal(fromModel, 'casting');
  assert.equal(await selectStudioTopic('Any internships?', '', env, async () => reply('https://example.org/')), 'careers');
  assert.equal(await selectStudioTopic('Any internships?', '', env, async () => { throw new Error('Timeout'); }), 'careers');
});
