import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config';

/** Whether a real Claude API key is configured. */
export const aiConfigured = Boolean(config.ANTHROPIC_API_KEY);

const client = aiConfigured ? new Anthropic({ apiKey: config.ANTHROPIC_API_KEY }) : null;

export interface AiTurn {
  role: 'user' | 'assistant';
  text: string;
}

/**
 * Generate an AI auto-reply from conversation context.
 * Degrades gracefully: with no API key it returns a clear fallback so the flow
 * still advances and the feature is testable without credentials.
 */
export async function generateAIReply(
  systemPrompt: string,
  knowledge: string,
  history: AiTurn[],
): Promise<{ text: string; usedAI: boolean }> {
  if (!client) {
    return {
      text: "Thanks for your message! Our AI assistant isn't configured yet — a team member will reply shortly.",
      usedAI: false,
    };
  }

  const system = knowledge.trim()
    ? `${systemPrompt}\n\nKnowledge base you can use to answer:\n${knowledge}`
    : systemPrompt;

  try {
    const message = await client.messages.create({
      model: config.AI_MODEL,
      max_tokens: 1024,
      system,
      messages: history.map((t) => ({ role: t.role, content: t.text })),
    });
    const text = message.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('')
      .trim();
    return { text: text || "I'm not sure how to help with that — let me get a human.", usedAI: true };
  } catch (err) {
    console.error('[ai] generation failed:', err instanceof Error ? err.message : err);
    return {
      text: "Sorry, I hit an error answering that. A team member will follow up shortly.",
      usedAI: false,
    };
  }
}
