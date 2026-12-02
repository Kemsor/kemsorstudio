import { Router } from 'express';
import { rateLimited } from './security.js';
import { studioGuideReply, studioGuideTopic, studioTopics } from '../../shared/studio-chat.js';

export async function selectStudioTopic(question, previousTopic, env = process.env, request = fetch) {
  const apiKey = env.STUDIO_CHAT_OPENAI_API_KEY;
  if (!apiKey) return studioGuideTopic(question, previousTopic);

  const topics = Object.keys(studioTopics);
  const destinations = topics.map(id => `${id}: ${studioTopics[id].answer}`).join('\n');
  try {
    const response = await request('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: env.STUDIO_CHAT_OPENAI_MODEL || 'gpt-5-mini',
        instructions: `Classify a visitor question into a KEMSOR website topic. Match the actual intent, including paraphrases or questions in other languages. Use the previous topic only for a clear follow-up. If none fits, choose "none". Choose only a supplied topic ID.\n${destinations}`,
        input: JSON.stringify({ question, previousTopic }),
        reasoning: { effort: 'minimal' },
        max_output_tokens: 80,
        store: false,
        text: { format: { type: 'json_schema', name: 'studio_topic', strict: true, schema: {
          type: 'object',
          properties: { topic: { type: 'string', enum: [...topics, 'none'] } },
          required: ['topic'],
          additionalProperties: false,
        } } },
      }),
      signal: AbortSignal.timeout(7000),
    });
    if (response.ok) {
      const result = await response.json();
      const text = result.output?.flatMap(item => item.content || []).find(item => item.type === 'output_text')?.text;
      const topic = text && JSON.parse(text).topic;
      if (topics.includes(topic)) return topic;
      if (topic === 'none') return '';
    }
  } catch {
    // Keep the directory guide available if the AI provider times out or returns invalid data.
  }
  return studioGuideTopic(question, previousTopic);
}

export function studioChatRouter(db) {
  const router = Router();
  router.post('/api/studio-chat', async (req, res) => {
    const { question, previousTopic } = req.body || {};
    if (typeof question !== 'string' || !question.trim() || question.length > 400) {
      return res.status(422).json({ error: 'Enter a question of up to 400 characters.' });
    }
    if (await rateLimited(db, `studio-chat:${req.ip}`, 24, 600)) {
      return res.status(429).json({ error: 'Please wait a moment before asking another question.' });
    }
    const context = typeof previousTopic === 'string' && Object.hasOwn(studioTopics, previousTopic) ? previousTopic : '';
    const topic = await selectStudioTopic(question.trim(), context);
    res.json(studioGuideReply(topic));
  });
  return router;
}
