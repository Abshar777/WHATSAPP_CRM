'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  Handle,
  Position,
  addEdge,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type Connection,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { api } from '@/lib/api';

// ---------- domain types ----------

type Kind = 'trigger' | 'message' | 'question' | 'ai' | 'handoff' | 'end';

interface Option {
  label: string;
  keyword: string;
  next: string | null;
}

interface NodeData extends Record<string, unknown> {
  kind: Kind;
  text?: string;
  options?: Option[];
  systemPrompt?: string;
}

export interface BotDef {
  id: string;
  name: string;
  enabled: boolean;
  triggerKeywords: string[];
  matchAll: boolean;
  nodes: { id: string; type: Kind; position: { x: number; y: number }; data: Record<string, unknown> }[];
  edges: { id: string; source: string; target: string }[];
  aiConfig: { enabled: boolean; systemPrompt: string; knowledge: string };
  awayMessage: string | null;
  workingHours: { enabled: boolean; timezone: string; days: number[]; start: string; end: string };
}

const KIND_META: Record<Kind, { label: string; color: string; emoji: string }> = {
  trigger: { label: 'Trigger', color: '#0ea5e9', emoji: '⚡' },
  message: { label: 'Message', color: '#14b8a6', emoji: '💬' },
  question: { label: 'Question', color: '#8b5cf6', emoji: '❓' },
  ai: { label: 'AI Reply', color: '#f59e0b', emoji: '✨' },
  handoff: { label: 'Handoff', color: '#ef4444', emoji: '🧑' },
  end: { label: 'End', color: '#6b7280', emoji: '⏹' },
};

const clamp2 = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as const, overflow: 'hidden' };

// ---------- custom node renderer ----------

function BotNode({ data, selected }: NodeProps) {
  const d = data as NodeData;
  const meta = KIND_META[d.kind] ?? KIND_META.message;
  return (
    <div
      className={`w-48 rounded-lg border-2 bg-white px-3 py-2 shadow-sm ${selected ? 'ring-2 ring-brand ring-offset-1' : ''}`}
      style={{ borderColor: meta.color }}
    >
      {d.kind !== 'trigger' && <Handle type="target" position={Position.Top} />}
      <div className="text-xs font-semibold" style={{ color: meta.color }}>
        {meta.emoji} {meta.label}
      </div>
      <div className="mt-1 text-[11px] text-gray-600" style={clamp2}>
        {d.text || (d.kind === 'ai' ? '(AI-generated answer)' : d.kind === 'trigger' ? '(flow start)' : '…')}
      </div>
      {d.kind === 'question' && (d.options?.length ?? 0) > 0 && (
        <div className="mt-1 text-[10px] text-gray-400">{d.options!.length} option(s)</div>
      )}
      {d.kind !== 'end' && d.kind !== 'handoff' && <Handle type="source" position={Position.Bottom} />}
    </div>
  );
}

const nodeTypes = { botNode: BotNode };

// ---------- builder ----------

function toRfNodes(bot: BotDef): Node[] {
  return (bot.nodes ?? []).map((n) => ({
    id: n.id,
    type: 'botNode',
    position: n.position ?? { x: 0, y: 0 },
    data: { kind: n.type, ...(n.data ?? {}) } as NodeData,
  }));
}
function toRfEdges(bot: BotDef): Edge[] {
  return (bot.edges ?? []).map((e) => ({ id: e.id, source: e.source, target: e.target }));
}

let idc = 0;
const newId = (k: Kind) => `${k}-${Date.now().toString(36)}${idc++}`;

function Builder({ bot, onSaved }: { bot: BotDef; onSaved: () => void }) {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(toRfNodes(bot));
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(toRfEdges(bot));
  const [selId, setSelId] = useState<string | null>(null);

  const [name, setName] = useState(bot.name);
  const [enabled, setEnabled] = useState(bot.enabled);
  const [matchAll, setMatchAll] = useState(bot.matchAll);
  const [keywords, setKeywords] = useState((bot.triggerKeywords ?? []).join(', '));
  const [aiKnowledge, setAiKnowledge] = useState(bot.aiConfig?.knowledge ?? '');
  const [aiSystem, setAiSystem] = useState(bot.aiConfig?.systemPrompt ?? '');
  const [awayMessage, setAwayMessage] = useState(bot.awayMessage ?? '');

  const [tab, setTab] = useState<'design' | 'settings' | 'test'>('design');
  const [saveMsg, setSaveMsg] = useState('');
  const [testInputs, setTestInputs] = useState('hi\n1');
  const [transcript, setTranscript] = useState<{ from: string; text: string; nodeType?: string }[] | null>(null);
  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  const onConnect = useCallback((c: Connection) => setEdges((eds) => addEdge(c, eds)), [setEdges]);

  // Display-only edges for question → option branches (persisted inside option.next, not the edges array).
  const optionEdges = useMemo<Edge[]>(
    () =>
      nodes.flatMap((n) => {
        const d = n.data as NodeData;
        if (d.kind !== 'question') return [];
        return (d.options ?? [])
          .filter((o) => o.next)
          .map((o, i) => ({
            id: `opt-${n.id}-${i}`,
            source: n.id,
            target: o.next as string,
            label: o.keyword || o.label || '·',
            animated: true,
            style: { stroke: '#8b5cf6', strokeDasharray: '5 4' },
            labelStyle: { fontSize: 10, fill: '#8b5cf6' },
          }));
      }),
    [nodes],
  );
  const shownEdges = useMemo(() => [...edges, ...optionEdges], [edges, optionEdges]);

  const selected = nodes.find((n) => n.id === selId) ?? null;
  const nodeLabel = (id: string) => {
    const n = nodes.find((x) => x.id === id);
    if (!n) return id;
    const d = n.data as NodeData;
    return `${KIND_META[d.kind].emoji} ${(d.text || KIND_META[d.kind].label).slice(0, 24)}`;
  };

  function patchSelected(patch: Partial<NodeData>) {
    if (!selId) return;
    setNodes((ns) => ns.map((n) => (n.id === selId ? { ...n, data: { ...n.data, ...patch } } : n)));
  }

  function addNode(kind: Kind) {
    const id = newId(kind);
    const data: NodeData = { kind, text: kind === 'message' ? 'New message' : kind === 'question' ? 'Your question?' : '' };
    if (kind === 'question') data.options = [];
    setNodes((ns) => [...ns, { id, type: 'botNode', position: { x: 120 + Math.random() * 240, y: 120 + Math.random() * 200 }, data }]);
    setSelId(id);
  }

  function removeSelected() {
    if (!selId) return;
    setNodes((ns) => ns.filter((n) => n.id !== selId));
    setEdges((es) => es.filter((e) => e.source !== selId && e.target !== selId));
    setSelId(null);
  }

  function serialize(): Partial<BotDef> {
    return {
      name,
      enabled,
      matchAll,
      triggerKeywords: keywords.split(',').map((s) => s.trim()).filter(Boolean),
      nodes: nodes.map((n) => {
        const d = n.data as NodeData;
        return { id: n.id, type: d.kind, position: n.position, data: { text: d.text, options: d.options, systemPrompt: d.systemPrompt } };
      }),
      edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target })),
      aiConfig: { enabled: nodes.some((n) => (n.data as NodeData).kind === 'ai'), systemPrompt: aiSystem, knowledge: aiKnowledge },
      awayMessage: awayMessage || null,
    };
  }

  async function save() {
    setBusy(true);
    setSaveMsg('');
    try {
      await api(`/chatbots/${bot.id}`, { method: 'PUT', body: JSON.stringify(serialize()) });
      setSaveMsg('Saved ✓');
      onSaved();
    } catch (err) {
      setSaveMsg(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function runTest() {
    setBusy(true);
    setTranscript(null);
    try {
      const inputs = testInputs.split('\n').map((s) => s.trim()).filter(Boolean);
      const res = await api<{ transcript: { from: string; text: string; nodeType?: string }[]; aiConfigured: boolean }>('/chatbots/simulate', {
        method: 'POST',
        body: JSON.stringify({ bot: serialize(), inputs }),
      });
      setTranscript(res.transcript);
      setAiReady(res.aiConfigured);
    } catch (err) {
      setTranscript([{ from: 'bot', text: err instanceof Error ? err.message : 'Test failed' }]);
    } finally {
      setBusy(false);
    }
  }

  const otherNodes = useMemo(() => nodes.filter((n) => (n.data as NodeData).kind !== 'trigger'), [nodes]);

  return (
    <div className="flex h-[calc(100vh-9rem)] flex-col rounded-xl border border-gray-200 bg-white">
      {/* toolbar */}
      <div className="flex items-center gap-2 border-b border-gray-100 px-4 py-2">
        <input value={name} onChange={(e) => setName(e.target.value)} className="rounded border border-gray-200 px-2 py-1 text-sm font-medium" />
        <label className="flex items-center gap-1 text-xs text-gray-600">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Enabled
        </label>
        <div className="ml-2 flex gap-1 text-xs">
          {(['design', 'settings', 'test'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded px-3 py-1 capitalize ${tab === t ? 'bg-brand-dark text-white' : 'bg-gray-100 text-gray-600'}`}>{t}</button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          {saveMsg && <span className="text-xs text-gray-500">{saveMsg}</span>}
          <button onClick={save} disabled={busy} className="rounded-lg bg-brand-dark px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50">Save</button>
        </div>
      </div>

      {tab === 'design' && (
        <div className="flex flex-1 overflow-hidden">
          {/* palette */}
          <div className="w-40 shrink-0 space-y-1 border-r border-gray-100 p-2">
            <p className="px-1 pb-1 text-[10px] font-semibold uppercase text-gray-400">Add step</p>
            {(['message', 'question', 'ai', 'handoff', 'end'] as Kind[]).map((k) => (
              <button key={k} onClick={() => addNode(k)} className="flex w-full items-center gap-2 rounded-md border border-gray-200 px-2 py-1.5 text-left text-xs text-gray-700 hover:bg-gray-50">
                <span>{KIND_META[k].emoji}</span> {KIND_META[k].label}
              </button>
            ))}
            <p className="px-1 pb-1 pt-3 text-[10px] text-gray-400">Drag between the dots to connect steps.</p>
          </div>

          {/* canvas */}
          <div className="flex-1">
            <ReactFlow
              nodes={nodes}
              edges={shownEdges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(_e, n) => setSelId(n.id)}
              onPaneClick={() => setSelId(null)}
              nodeTypes={nodeTypes}
              fitView
              proOptions={{ hideAttribution: true }}
            >
              <Background />
              <Controls />
            </ReactFlow>
          </div>

          {/* inspector */}
          <div className="w-72 shrink-0 overflow-y-auto border-l border-gray-100 p-3">
            {!selected ? (
              <p className="text-xs text-gray-400">Select a step to edit it.</p>
            ) : (
              <NodeInspector
                node={selected}
                otherNodes={otherNodes}
                nodeLabel={nodeLabel}
                onPatch={patchSelected}
                onRemove={removeSelected}
              />
            )}
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="flex-1 overflow-y-auto p-5">
          <div className="max-w-lg space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Trigger keywords</label>
              <input value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="hi, hello, menu" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
              <label className="mt-2 flex items-center gap-2 text-sm text-gray-600">
                <input type="checkbox" checked={matchAll} onChange={(e) => setMatchAll(e.target.checked)} /> Trigger on <b>any</b> inbound message (ignore keywords)
              </label>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">AI system prompt</label>
              <textarea value={aiSystem} onChange={(e) => setAiSystem(e.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">AI knowledge base</label>
              <textarea value={aiKnowledge} onChange={(e) => setAiKnowledge(e.target.value)} rows={5} placeholder="Facts the AI can use to answer…" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Away message (sent outside working hours)</label>
              <input value={awayMessage} onChange={(e) => setAwayMessage(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            </div>
          </div>
        </div>
      )}

      {tab === 'test' && (
        <div className="flex flex-1 overflow-hidden">
          <div className="w-72 shrink-0 space-y-2 border-r border-gray-100 p-4">
            <p className="text-sm font-medium text-gray-700">Simulate a conversation</p>
            <p className="text-xs text-gray-400">One customer message per line. The first should match a trigger.</p>
            <textarea value={testInputs} onChange={(e) => setTestInputs(e.target.value)} rows={6} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            <button onClick={runTest} disabled={busy} className="w-full rounded-lg bg-brand-dark px-4 py-2 text-sm font-medium text-white disabled:opacity-50">Run test</button>
            {aiReady === false && <p className="text-[11px] text-amber-600">No Claude API key set — AI steps use a safe fallback reply.</p>}
          </div>
          <div className="flex-1 overflow-y-auto bg-[#e5ddd5] p-4">
            {!transcript ? (
              <p className="text-sm text-gray-500">Run a test to preview the conversation.</p>
            ) : (
              <div className="mx-auto max-w-md space-y-2">
                {transcript.map((t, i) => (
                  <div key={i} className={`flex ${t.from === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm shadow ${t.from === 'user' ? 'bg-[#dcf8c6] text-gray-800' : 'bg-white text-gray-800'}`}>
                      {t.text}
                      {t.nodeType && t.from === 'bot' && <div className="mt-0.5 text-[9px] uppercase text-gray-400">{t.nodeType}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- node inspector ----------

function NodeInspector({
  node,
  otherNodes,
  nodeLabel,
  onPatch,
  onRemove,
}: {
  node: Node;
  otherNodes: Node[];
  nodeLabel: (id: string) => string;
  onPatch: (patch: Partial<NodeData>) => void;
  onRemove: () => void;
}) {
  const d = node.data as NodeData;
  const meta = KIND_META[d.kind];
  const options = d.options ?? [];

  function setOption(i: number, patch: Partial<Option>) {
    const next = options.map((o, idx) => (idx === i ? { ...o, ...patch } : o));
    onPatch({ options: next });
  }
  function addOption() {
    onPatch({ options: [...options, { label: '', keyword: '', next: null }] });
  }
  function removeOption(i: number) {
    onPatch({ options: options.filter((_, idx) => idx !== i) });
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold" style={{ color: meta.color }}>{meta.emoji} {meta.label}</span>
        {d.kind !== 'trigger' && <button onClick={onRemove} className="text-xs text-red-500">Delete</button>}
      </div>

      {d.kind === 'trigger' && <p className="text-xs text-gray-400">This is where the flow starts. Configure trigger keywords in the Settings tab.</p>}

      {(d.kind === 'message' || d.kind === 'question' || d.kind === 'handoff' || d.kind === 'end') && (
        <div>
          <label className="block text-xs font-medium text-gray-600">{d.kind === 'question' ? 'Question text' : 'Message text'}</label>
          <textarea value={d.text ?? ''} onChange={(e) => onPatch({ text: e.target.value })} rows={3} className="mt-1 w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm" />
        </div>
      )}

      {d.kind === 'ai' && (
        <div>
          <label className="block text-xs font-medium text-gray-600">System prompt override (optional)</label>
          <textarea value={d.systemPrompt ?? ''} onChange={(e) => onPatch({ systemPrompt: e.target.value })} rows={3} placeholder="Leave blank to use the bot-level AI prompt" className="mt-1 w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm" />
        </div>
      )}

      {d.kind === 'question' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-600">Answer options</span>
            <button onClick={addOption} className="text-xs text-brand-dark">+ Add</button>
          </div>
          <p className="text-[10px] text-gray-400">First option whose keyword appears in the reply wins.</p>
          {options.map((o, i) => (
            <div key={i} className="space-y-1 rounded-lg border border-gray-200 p-2">
              <div className="flex gap-1">
                <input value={o.keyword} onChange={(e) => setOption(i, { keyword: e.target.value })} placeholder="keyword (e.g. 1)" className="w-1/2 rounded border border-gray-200 px-2 py-1 text-xs" />
                <button onClick={() => removeOption(i)} className="ml-auto text-xs text-red-400">✕</button>
              </div>
              <input value={o.label} onChange={(e) => setOption(i, { label: e.target.value })} placeholder="label (e.g. Pricing)" className="w-full rounded border border-gray-200 px-2 py-1 text-xs" />
              <select value={o.next ?? ''} onChange={(e) => setOption(i, { next: e.target.value || null })} className="w-full rounded border border-gray-200 px-2 py-1 text-xs">
                <option value="">→ go to… (none)</option>
                {otherNodes.filter((n) => n.id !== node.id).map((n) => (
                  <option key={n.id} value={n.id}>{nodeLabel(n.id)}</option>
                ))}
              </select>
            </div>
          ))}
          {options.length === 0 && <p className="text-[10px] text-gray-400">No options = free-text answer; flow continues to the connected step.</p>}
        </div>
      )}
    </div>
  );
}

export default function FlowBuilder(props: { bot: BotDef; onSaved: () => void }) {
  return (
    <ReactFlowProvider>
      <Builder {...props} />
    </ReactFlowProvider>
  );
}
