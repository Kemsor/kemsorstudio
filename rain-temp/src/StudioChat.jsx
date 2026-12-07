import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, MessageCircle, Send, X } from 'lucide-react';
import { studioGuideReply, studioGuideTopic } from '../../shared/studio-chat.js';
import './studio-chat.css';

const suggestions = ['How do I apply for an audition?', 'Where should I send my project brief?', 'Which form should I use?'];
const siteHref = href => import.meta.env.BASE_URL + href.slice(1);

async function getReply(question, previousTopic, signal) {
  try {
    const csrf = await fetch('/api/csrf', { signal });
    if (!csrf.ok) throw new Error();
    const { token } = await csrf.json();
    const response = await fetch('/api/studio-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
      body: JSON.stringify({ question, previousTopic }),
      signal,
    });
    if (response.ok) return await response.json();
  } catch (error) {
    if (signal.aborted) throw error;
  }
  return studioGuideReply(studioGuideTopic(question, previousTopic));
}

export default function StudioChat({ visible }) {
  const launch = useRef(null);
  const input = useRef(null);
  const log = useRef(null);
  const request = useRef(null);
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [topic, setTopic] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) input.current?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    if (!visible) setOpen(false);
  }, [visible]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, open]);
  useEffect(() => () => request.current?.abort(), []);

  const close = () => {
    setOpen(false);
    launch.current?.focus();
  };

  async function ask(text) {
    const message = text.trim();
    if (!message || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]);
    setQuestion('');
    setMessages(current => [...current, { question: message }]);
    setBusy(true);
    try {
      const reply = await getReply(message, topic, signal);
      setTopic(reply.topic);
      setMessages(current => [...current, reply]);
    } catch {
      if (controller.signal.aborted) return;
      const reply = studioGuideReply(studioGuideTopic(message, topic));
      setTopic(reply.topic);
      setMessages(current => [...current, reply]);
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <div className="studio-chat" hidden={!visible} onKeyDown={event => { if (open && event.key === 'Escape') close(); }}>
    {open && <section className="studio-chat-panel" id="studio-chat-panel" aria-labelledby="studio-chat-title">
      <header className="studio-chat-header">
        <h2 id="studio-chat-title">Ask KEMSOR</h2>
        <button type="button" aria-label="Close studio chat" onClick={close}><X size={20} aria-hidden="true"/></button>
      </header>
      <div className="studio-chat-log" role="log" aria-label="Chat messages" ref={log} data-lenis-prevent>
        <p className="studio-chat-answer">Ask me about KEMSOR’s services, auditions, careers, FilmDesk or which form to use.</p>
        {!messages.length && <div className="studio-chat-suggestions">
          {suggestions.map(text => <button type="button" key={text} onClick={() => ask(text)}>{text}</button>)}
        </div>}
        {messages.map((message, index) => message.question
          ? <p className="studio-chat-question" key={index}>{message.question}</p>
          : <div className="studio-chat-answer" key={index}>
            <p>{message.answer}</p>
            <ul>{message.links.map(([label, href]) => <li key={href}>
              <a href={siteHref(href)} onClick={() => setOpen(false)}>{label}<ArrowUpRight size={14} aria-hidden="true"/></a>
            </li>)}</ul>
          </div>)}
        {busy && <p className="studio-chat-status" role="status">Finding the right page…</p>}
      </div>
      <form className="studio-chat-form" onSubmit={event => { event.preventDefault(); ask(question); }}>
        <input ref={input} type="text" aria-label="Your question" placeholder="Ask about KEMSOR…" value={question} maxLength="400" onChange={event => setQuestion(event.target.value)} />
        <button type="submit" aria-label="Send question" disabled={busy || !question.trim()}><Send size={18} aria-hidden="true"/></button>
      </form>
    </section>}
    <button ref={launch} className="studio-chat-launch" type="button" aria-expanded={open} aria-controls={open ? 'studio-chat-panel' : undefined} onClick={open ? close : () => setOpen(true)}>
      <MessageCircle size={19} aria-hidden="true"/> Ask KEMSOR
    </button>
  </div>;
}
