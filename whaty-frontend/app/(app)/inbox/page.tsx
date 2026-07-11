'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { getSocket } from '@/lib/socket';

// ---- Types (mirror the backend response shapes) ----
interface Contact {
  id: string;
  waPhone: string;
  name: string | null;
  category?: string | null;
  tags?: string[];
  optIn?: boolean;
}
interface LastMessage {
  body: string | null;
  type: string;
  direction: 'INBOUND' | 'OUTBOUND';
}
interface Conversation {
  id: string;
  status: 'OPEN' | 'PENDING' | 'CLOSED';
  assignedUserId: string | null;
  labels: string[];
  contact: Contact | null;
  unreadCount: number;
  lastMessageAt: string | null;
  lastMessage: LastMessage | null;
  windowOpen: boolean;
  windowExpiresAt: string | null;
}
interface Message {
  id: string;
  direction: 'INBOUND' | 'OUTBOUND';
  type: string;
  body: string | null;
  mediaUrl: string | null;
  status: 'QUEUED' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';
  errorMessage?: string | null;
  timestamp: string;
}
interface Note {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}
interface TeamMember {
  id: string;
  name: string;
  email: string;
}

const STATUS_FILTERS = ['All', 'OPEN', 'PENDING', 'CLOSED'] as const;

function timeShort(iso: string | null) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function Ticks({ m }: { m: Message }) {
  if (m.direction !== 'OUTBOUND') return null;
  if (m.status === 'FAILED') return <span title={m.errorMessage ?? 'Failed'} className="text-red-500">!</span>;
  if (m.status === 'QUEUED') return <span className="text-gray-400">🕐</span>;
  const read = m.status === 'READ';
  const double = m.status === 'DELIVERED' || m.status === 'READ';
  return <span className={read ? 'text-sky-500' : 'text-gray-400'}>{double ? '✓✓' : '✓'}</span>;
}

export default function InboxPage() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>('All');
  const [assigneeFilter, setAssigneeFilter] = useState<'all' | 'me' | 'unassigned'>('all');
  const [search, setSearch] = useState('');

  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [contact, setContact] = useState<Contact | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);

  const [composer, setComposer] = useState('');
  const [sending, setSending] = useState(false);
  const [noteText, setNoteText] = useState('');
  const threadRef = useRef<HTMLDivElement>(null);
  const activeIdRef = useRef<string | null>(null);
  activeIdRef.current = activeId;

  const active = conversations.find((c) => c.id === activeId) ?? null;

  // ---- Loaders ----
  const loadConversations = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== 'All') params.set('status', statusFilter);
    if (assigneeFilter !== 'all') params.set('assignee', assigneeFilter);
    const qs = params.toString();
    const data = await api<Conversation[]>(`/conversations${qs ? `?${qs}` : ''}`);
    setConversations(data);
  }, [statusFilter, assigneeFilter]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Team list for the assignee dropdown (admins/managers only; agents get 403 → ignore).
  useEffect(() => {
    api<TeamMember[]>('/users/team')
      .then(setTeam)
      .catch(() => setTeam([]));
  }, []);

  // Deep-link: pick up ?chatId= on first load.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('chatId');
    if (id) setActiveId(id);
  }, []);

  const openConversation = useCallback(async (id: string) => {
    setActiveId(id);
    window.history.replaceState(null, '', `/inbox?chatId=${id}`);
    const [msgs, convNotes] = await Promise.all([
      api<Message[]>(`/conversations/${id}/messages`),
      api<Note[]>(`/conversations/${id}/notes`),
    ]);
    setMessages(msgs);
    setNotes(convNotes);
    // Reset unread + load contact.
    const conv = conversations.find((c) => c.id === id);
    if (conv?.contact) api<Contact>(`/contacts/${conv.contact.id}`).then(setContact).catch(() => setContact(conv.contact));
    if (conv && conv.unreadCount > 0) {
      api(`/conversations/${id}/read`, { method: 'POST' }).catch(() => undefined);
      setConversations((cs) => cs.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c)));
    }
  }, [conversations]);

  // Scroll thread to bottom on new messages.
  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight });
  }, [messages]);

  // ---- Realtime ----
  useEffect(() => {
    if (!user) return;
    const socket = getSocket();

    const onMessageNew = (p: { conversationId: string; message: Message; conversation: Partial<Conversation> }) => {
      if (p.conversationId === activeIdRef.current) {
        setMessages((ms) => (ms.some((m) => m.id === p.message.id) ? ms : [...ms, p.message]));
        api(`/conversations/${p.conversationId}/read`, { method: 'POST' }).catch(() => undefined);
      }
      // Refresh the list so ordering / previews / unread badges stay correct.
      loadConversations();
    };
    const onStatus = (p: { conversationId: string; messageId: string; status: Message['status'] }) => {
      if (p.conversationId === activeIdRef.current) {
        setMessages((ms) => ms.map((m) => (m.id === p.messageId ? { ...m, status: p.status } : m)));
      }
    };
    const onConvUpdated = () => loadConversations();
    const onNoteNew = (p: { conversationId: string; note: Note }) => {
      // Dedupe: addNote already appended this note locally, and the socket echoes
      // it back to the sender too — without this guard the note renders twice
      // (duplicate React key). Mirrors the message:new handler above.
      if (p.conversationId === activeIdRef.current) {
        setNotes((ns) => (ns.some((n) => n.id === p.note.id) ? ns : [...ns, p.note]));
      }
    };

    socket.on('message:new', onMessageNew);
    socket.on('message:status', onStatus);
    socket.on('conversation:updated', onConvUpdated);
    socket.on('note:new', onNoteNew);
    return () => {
      socket.off('message:new', onMessageNew);
      socket.off('message:status', onStatus);
      socket.off('conversation:updated', onConvUpdated);
      socket.off('note:new', onNoteNew);
    };
  }, [user, loadConversations]);

  // ---- Actions ----
  async function sendText(e: FormEvent) {
    e.preventDefault();
    if (!activeId || !composer.trim()) return;
    setSending(true);
    try {
      await api(`/conversations/${activeId}/send`, {
        method: 'POST',
        body: JSON.stringify({ type: 'text', text: { body: composer.trim() } }),
      });
      setComposer('');
      // The realtime message:new echo appends the message.
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to send');
    } finally {
      setSending(false);
    }
  }

  async function sendTemplate() {
    if (!activeId) return;
    setSending(true);
    try {
      await api(`/conversations/${activeId}/send`, {
        method: 'POST',
        body: JSON.stringify({ type: 'template', template: { name: 'hello_world', language: 'en_US' } }),
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to send template');
    } finally {
      setSending(false);
    }
  }

  async function patchConversation(patch: Record<string, unknown>) {
    if (!activeId) return;
    await api(`/conversations/${activeId}`, { method: 'PATCH', body: JSON.stringify(patch) });
    loadConversations();
  }

  async function addNote(e: FormEvent) {
    e.preventDefault();
    if (!activeId || !noteText.trim()) return;
    const created = await api<Note>(`/conversations/${activeId}/notes`, {
      method: 'POST',
      body: JSON.stringify({ body: noteText.trim() }),
    });
    // Idempotent append: the note:new socket echo may have already added this
    // note (it can arrive before this await resolves), so guard against a
    // duplicate React key. onNoteNew has the mirror guard.
    setNotes((ns) => (ns.some((n) => n.id === created.id) ? ns : [...ns, created]));
    setNoteText('');
  }

  async function updateContact(patch: Record<string, unknown>) {
    if (!contact) return;
    const updated = await api<Contact>(`/contacts/${contact.id}`, { method: 'PATCH', body: JSON.stringify(patch) });
    setContact(updated);
  }

  const visible = conversations.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (c.contact?.name ?? '').toLowerCase().includes(q) || (c.contact?.waPhone ?? '').includes(q);
  });

  return (
    <div className="flex h-[calc(100vh-8rem)] overflow-hidden rounded-xl border border-gray-200 bg-white">
      {/* ---- Left: conversation list ---- */}
      <div className="flex w-80 shrink-0 flex-col border-r border-gray-200">
        <div className="space-y-2 border-b border-gray-100 p-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or number"
            className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-brand focus:outline-none"
          />
          <div className="flex gap-1 text-xs">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`rounded px-2 py-1 ${statusFilter === s ? 'bg-brand-dark text-white' : 'bg-gray-100 text-gray-600'}`}
              >
                {s}
              </button>
            ))}
          </div>
          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value as typeof assigneeFilter)}
            className="w-full rounded-lg border border-gray-300 px-2 py-1 text-xs text-gray-600"
          >
            <option value="all">All assignees</option>
            <option value="me">Assigned to me</option>
            <option value="unassigned">Unassigned</option>
          </select>
        </div>
        <div className="flex-1 overflow-y-auto">
          {visible.length === 0 && <p className="p-4 text-sm text-gray-400">No conversations.</p>}
          {visible.map((c) => (
            <button
              key={c.id}
              onClick={() => openConversation(c.id)}
              className={`flex w-full flex-col gap-0.5 border-b border-gray-50 px-3 py-2.5 text-left hover:bg-gray-50 ${
                c.id === activeId ? 'bg-brand/5' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="truncate text-sm font-medium text-gray-900">
                  {c.contact?.name ?? c.contact?.waPhone ?? 'Unknown'}
                </span>
                <span className="text-[10px] text-gray-400">{timeShort(c.lastMessageAt)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="truncate text-xs text-gray-500">
                  {c.lastMessage?.direction === 'OUTBOUND' ? 'You: ' : ''}
                  {c.lastMessage?.body ?? '—'}
                </span>
                {c.unreadCount > 0 && (
                  <span className="ml-2 rounded-full bg-brand px-1.5 text-[10px] font-semibold text-white">
                    {c.unreadCount}
                  </span>
                )}
              </div>
              <div className="flex gap-1">
                <span className={`text-[9px] uppercase ${c.status === 'OPEN' ? 'text-green-600' : c.status === 'PENDING' ? 'text-amber-600' : 'text-gray-400'}`}>
                  {c.status}
                </span>
                {c.labels.map((l) => (
                  <span key={l} className="rounded bg-gray-100 px-1 text-[9px] text-gray-500">{l}</span>
                ))}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* ---- Center: thread ---- */}
      <div className="flex min-w-0 flex-1 flex-col">
        {!active ? (
          <div className="flex flex-1 items-center justify-center text-sm text-gray-400">
            Select a conversation
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-gray-200 px-4 py-2.5">
              <div>
                <div className="text-sm font-semibold text-gray-900">{active.contact?.name ?? active.contact?.waPhone}</div>
                <div className="text-xs text-gray-400">{active.contact?.waPhone}</div>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] ${
                  active.windowOpen ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                }`}
                title={active.windowExpiresAt ? `Window closes ${new Date(active.windowExpiresAt).toLocaleString()}` : ''}
              >
                {active.windowOpen ? '24h window open' : 'Window closed'}
              </span>
            </div>

            <div ref={threadRef} className="flex-1 space-y-2 overflow-y-auto bg-gray-50 p-4">
              {messages.map((m) => (
                <div key={m.id} className={`flex ${m.direction === 'OUTBOUND' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[70%] rounded-2xl px-3 py-2 text-sm ${
                      m.direction === 'OUTBOUND' ? 'bg-brand text-white' : 'bg-white text-gray-800 shadow-sm'
                    }`}
                  >
                    <div className="whitespace-pre-wrap break-words">{m.body ?? `[${m.type.toLowerCase()}]`}</div>
                    <div className={`mt-0.5 flex items-center justify-end gap-1 text-[10px] ${m.direction === 'OUTBOUND' ? 'text-white/70' : 'text-gray-400'}`}>
                      {timeShort(m.timestamp)} <Ticks m={m} />
                    </div>
                  </div>
                </div>
              ))}
              {messages.length === 0 && <p className="text-center text-sm text-gray-400">No messages yet.</p>}
            </div>

            {/* Composer — window-aware */}
            {active.windowOpen ? (
              <form onSubmit={sendText} className="flex items-center gap-2 border-t border-gray-200 p-3">
                <input
                  value={composer}
                  onChange={(e) => setComposer(e.target.value)}
                  placeholder="Type a message…"
                  className="flex-1 rounded-full border border-gray-300 px-4 py-2 text-sm focus:border-brand focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !composer.trim()}
                  className="rounded-full bg-brand-dark px-4 py-2 text-sm font-medium text-white hover:bg-brand-teal disabled:opacity-50"
                >
                  Send
                </button>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-2 border-t border-gray-200 bg-amber-50 p-3 text-sm">
                <span className="text-amber-700">Outside the 24-hour window — only templates can be sent.</span>
                <button
                  onClick={sendTemplate}
                  disabled={sending}
                  className="rounded-lg bg-brand-dark px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-teal disabled:opacity-50"
                >
                  Send hello_world template
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* ---- Right: contact info + notes ---- */}
      {active && (
        <div className="flex w-72 shrink-0 flex-col overflow-y-auto border-l border-gray-200 p-4 text-sm">
          <h3 className="mb-2 font-semibold text-gray-900">Contact</h3>
          <label className="mb-1 block text-xs text-gray-500">Name</label>
          <input
            defaultValue={contact?.name ?? ''}
            key={`name-${contact?.id}`}
            onBlur={(e) => e.target.value !== (contact?.name ?? '') && updateContact({ name: e.target.value || null })}
            className="mb-3 w-full rounded border border-gray-300 px-2 py-1 text-sm"
          />
          <label className="mb-1 block text-xs text-gray-500">Category</label>
          <input
            defaultValue={contact?.category ?? ''}
            key={`cat-${contact?.id}`}
            onBlur={(e) => e.target.value !== (contact?.category ?? '') && updateContact({ category: e.target.value || null })}
            placeholder="e.g. Lead, VIP"
            className="mb-3 w-full rounded border border-gray-300 px-2 py-1 text-sm"
          />

          <h3 className="mb-2 mt-2 font-semibold text-gray-900">Conversation</h3>
          <label className="mb-1 block text-xs text-gray-500">Status</label>
          <select
            value={active.status}
            onChange={(e) => patchConversation({ status: e.target.value })}
            className="mb-3 w-full rounded border border-gray-300 px-2 py-1 text-sm"
          >
            <option value="OPEN">Open</option>
            <option value="PENDING">Pending</option>
            <option value="CLOSED">Closed</option>
          </select>

          <label className="mb-1 block text-xs text-gray-500">Assignee</label>
          <select
            value={active.assignedUserId ?? ''}
            onChange={(e) => patchConversation({ assignedUserId: e.target.value || null })}
            className="mb-3 w-full rounded border border-gray-300 px-2 py-1 text-sm"
          >
            <option value="">Unassigned</option>
            {team.map((m) => (
              <option key={m.id} value={m.id}>{m.name}{m.id === user?.id ? ' (me)' : ''}</option>
            ))}
          </select>

          <label className="mb-1 block text-xs text-gray-500">Labels (comma-separated)</label>
          <input
            defaultValue={active.labels.join(', ')}
            key={`lbl-${active.id}-${active.labels.join(',')}`}
            onBlur={(e) => {
              const labels = e.target.value.split(',').map((s) => s.trim()).filter(Boolean);
              if (labels.join(',') !== active.labels.join(',')) patchConversation({ labels });
            }}
            className="mb-3 w-full rounded border border-gray-300 px-2 py-1 text-sm"
          />

          <h3 className="mb-2 mt-2 font-semibold text-gray-900">Internal notes</h3>
          <div className="mb-2 space-y-2">
            {notes.map((n) => (
              <div key={n.id} className="rounded bg-amber-50 p-2 text-xs">
                <div className="text-gray-700">{n.body}</div>
                <div className="mt-1 text-[10px] text-gray-400">{n.authorName} · {timeShort(n.createdAt)}</div>
              </div>
            ))}
            {notes.length === 0 && <p className="text-xs text-gray-400">No notes.</p>}
          </div>
          <form onSubmit={addNote} className="flex gap-1">
            <input
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Add a note…"
              className="flex-1 rounded border border-gray-300 px-2 py-1 text-xs"
            />
            <button type="submit" className="rounded bg-gray-800 px-2 text-xs text-white">Add</button>
          </form>
        </div>
      )}
    </div>
  );
}
