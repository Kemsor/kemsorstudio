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

test('The studio guide distinguishes forms and keeps a follow-up on its topic', () => {
  const questions = [
    ['Which form should I use?', 'forms', '/contact/#project-brief'],
    ['How do I learn acting?', 'actingSchool', '/contact/?category=creative&subject=Acting%20School%20enquiry#project-brief'],
    ['How do I book a portfolio shoot?', 'artistStudio', '/artist-digital-media-studio/#send-enquiry'],
    ['Where can I apply for an internship?', 'internship', '/career-application/?type=internship'],
    ['How do I join the crew network?', 'freelance', '/career-application/?type=freelance'],
    ['I want to register as a director', 'directorRegistration', '/join/director/'],
    ['Where can I submit my screenplay?', 'scriptSubmission', '/filmdesk/#fd-visitor-plan'],
    ['Can you help with filming permits in Uttarakhand?', 'india', '/shoot-in-uttarakhand/'],
    ['How do I partner with KEMSOR?', 'partnerships', '/partner-with-us/'],
    ['Was my application accepted?', 'status', '/contact/?category=general&subject=Application%20or%20enquiry%20follow-up#project-brief'],
  ];
  for (const [question, topic, link] of questions) {
    assert.equal(studioGuideTopic(question), topic, question);
    assert.equal(studioGuideReply(topic).links[0][1], link, question);
  }
  assert.equal(studioGuideTopic('Where is the form?', 'artistStudio'), 'artistStudio');
  assert.equal(studioGuideTopic('Where is the internship form?', 'artistStudio'), 'internship');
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
  assert.equal(await selectStudioTopic('Any internships?', '', env, async () => reply('https://example.org/')), 'internship');
  assert.equal(await selectStudioTopic('Any internships?', '', env, async () => reply('none')), 'internship');
  assert.equal(await selectStudioTopic('Any internships?', '', env, async () => { throw new Error('Timeout'); }), 'internship');
});
