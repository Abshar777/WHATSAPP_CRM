// Ready-made flows a user can instantiate with one click. Positions are laid out
// vertically so they render sensibly in the React Flow editor immediately.

interface PrebuiltDef {
  key: string;
  name: string;
  description: string;
  bot: Record<string, unknown>;
}

const Y = (i: number) => ({ x: 240, y: 80 + i * 130 });

export const PREBUILT_TEMPLATES: PrebuiltDef[] = [
  {
    key: 'welcome-menu',
    name: 'Welcome Menu',
    description: 'Greets the customer and offers a numbered menu (pricing / support / human).',
    bot: {
      name: 'Welcome Menu',
      enabled: false,
      triggerKeywords: ['hi', 'hello', 'hey', 'menu', 'start'],
      matchAll: false,
      nodes: [
        { id: 'trigger', type: 'trigger', position: Y(0), data: {} },
        { id: 'greet', type: 'message', position: Y(1), data: { text: '👋 Welcome! How can we help you today?' } },
        {
          id: 'menu',
          type: 'question',
          position: Y(2),
          data: {
            text: 'Reply with a number:\n1️⃣ Pricing\n2️⃣ Support\n3️⃣ Talk to a human',
            options: [
              { label: 'Pricing', keyword: '1', next: 'pricing' },
              { label: 'Support', keyword: '2', next: 'support' },
              { label: 'Human', keyword: '3', next: 'handoff' },
            ],
          },
        },
        { id: 'pricing', type: 'message', position: { x: 40, y: 470 }, data: { text: '💳 Our plans start at $29/mo. See more at example.com/pricing' } },
        { id: 'support', type: 'message', position: { x: 240, y: 470 }, data: { text: '🛠️ Describe your issue and our team will jump in.' } },
        { id: 'handoff', type: 'handoff', position: { x: 440, y: 470 }, data: { text: '🧑‍💼 Connecting you to a team member…' } },
        { id: 'done', type: 'end', position: { x: 140, y: 600 }, data: { text: 'Anything else? Send "menu" to start over.' } },
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'greet' },
        { id: 'e2', source: 'greet', target: 'menu' },
        { id: 'e3', source: 'pricing', target: 'done' },
        { id: 'e4', source: 'support', target: 'done' },
      ],
    },
  },
  {
    key: 'lead-capture',
    name: 'Lead Capture',
    description: 'Collects name + interest, then hands off to a sales rep.',
    bot: {
      name: 'Lead Capture',
      enabled: false,
      triggerKeywords: ['quote', 'interested', 'pricing', 'buy'],
      matchAll: false,
      nodes: [
        { id: 'trigger', type: 'trigger', position: Y(0), data: {} },
        { id: 'intro', type: 'message', position: Y(1), data: { text: "Great! Let's get you a quote. 📝" } },
        { id: 'ask-name', type: 'question', position: Y(2), data: { text: "What's your name?", options: [] } },
        { id: 'ask-need', type: 'question', position: Y(3), data: { text: 'Which product are you interested in?', options: [] } },
        { id: 'handoff', type: 'handoff', position: Y(4), data: { text: 'Thanks! A sales rep will reach out shortly. 🙌' } },
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'intro' },
        { id: 'e2', source: 'intro', target: 'ask-name' },
        { id: 'e3', source: 'ask-name', target: 'ask-need' },
        { id: 'e4', source: 'ask-need', target: 'handoff' },
      ],
    },
  },
  {
    key: 'ai-faq',
    name: 'AI FAQ Assistant',
    description: 'Answers any incoming message using Claude and your knowledge base.',
    bot: {
      name: 'AI FAQ Assistant',
      enabled: false,
      triggerKeywords: [],
      matchAll: true,
      aiConfig: {
        enabled: true,
        systemPrompt: 'You are a friendly support assistant for our business. Answer using only the knowledge base. Keep replies under 3 sentences. If unsure, offer to connect a human.',
        knowledge: 'Business hours: Mon–Fri 9am–5pm.\nShipping: 3–5 business days, free over $50.\nReturns: 30-day money-back guarantee.\nSupport email: help@example.com',
      },
      nodes: [
        { id: 'trigger', type: 'trigger', position: Y(0), data: {} },
        { id: 'ai', type: 'ai', position: Y(1), data: { text: 'AI answer' } },
      ],
      edges: [{ id: 'e1', source: 'trigger', target: 'ai' }],
    },
  },
];

export function findPrebuilt(key: string): PrebuiltDef | undefined {
  return PREBUILT_TEMPLATES.find((t) => t.key === key);
}
