import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Filter, Search, ZoomIn, ZoomOut } from 'lucide-react';
import { Notebook, Page } from '../../types/folio';

interface KnowledgeGraphViewProps {
  notebooks: Notebook[];
  pages: Page[];
  onOpenPage: (notebookId: string, pageId: string) => void;
}

interface GraphNode {
  id: string;
  label: string;
  kind: 'notebook' | 'page' | 'tag';
  x: number;
  y: number;
  notebookId?: string;
  pageId?: string;
  degree: number;
}

interface GraphEdge {
  from: string;
  to: string;
  kind: 'contains' | 'wikilink' | 'tag';
}

export const KnowledgeGraphView: React.FC<KnowledgeGraphViewProps> = ({
  notebooks,
  pages,
  onOpenPage,
}) => {
  const [query, setQuery] = useState('');
  const [filterKind, setFilterKind] = useState<'all' | 'pages' | 'tags'>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);

  const graph = useMemo(() => {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];
    const width = 960;
    const height = 620;
    const cx = width / 2;
    const cy = height / 2;

    // Place notebooks in inner ring
    notebooks.forEach((nb, idx) => {
      const angle = (idx / Math.max(1, notebooks.length)) * Math.PI * 2 - Math.PI / 2;
      const r = notebooks.length === 1 ? 0 : 120;
      nodes.push({
        id: `nb:${nb.id}`,
        label: nb.title,
        kind: 'notebook',
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r,
        notebookId: nb.id,
        degree: 0,
      });
    });

    // Place pages around their parent notebook
    pages.forEach((pg, idx) => {
      const parent = nodes.find((n) => n.id === `nb:${pg.notebookId}`);
      const baseAngle = parent ? Math.atan2(parent.y - cy, parent.x - cx) : 0;
      const spread = ((idx % 5) - 2) * 0.42;
      const angle = baseAngle + spread + (idx * 0.23);
      const r = 215 + (idx % 3) * 32;
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;
      nodes.push({
        id: `pg:${pg.id}`,
        label: pg.title,
        kind: 'page',
        x: px,
        y: py,
        notebookId: pg.notebookId,
        pageId: pg.id,
        degree: 0,
      });
      edges.push({ from: `nb:${pg.notebookId}`, to: `pg:${pg.id}`, kind: 'contains' });
    });

    // Extract tags & wikilinks
    const tagSet = new Set<string>();
    pages.forEach((pg) => pg.tags.forEach((t) => tagSet.add(t)));
    const tags = Array.from(tagSet);
    if (filterKind !== 'pages') {
      tags.forEach((tg, idx) => {
        const angle = (idx / Math.max(1, tags.length)) * Math.PI * 2;
        const r = 290;
        nodes.push({
          id: `tg:${tg}`,
          label: `#${tg}`,
          kind: 'tag',
          x: cx + Math.cos(angle) * r,
          y: cy + Math.sin(angle) * r,
          degree: 0,
        });
      });
    }

    // Tag edges & [[wikilink]] edges
    pages.forEach((pg) => {
      if (filterKind !== 'pages') {
        pg.tags.forEach((tg) => {
          edges.push({ from: `pg:${pg.id}`, to: `tg:${tg}`, kind: 'tag' });
        });
      }
      const txt = [pg.documentText || '', pg.handwritingText, ...pg.elements.map((e) => e.data?.text || '')].join('\n');
      const regex = /\[\[([^\]]+)\]\]/g;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(txt)) !== null) {
        const target = pages.find((p) => p.title.toLowerCase() === match![1].trim().toLowerCase());
        if (target && target.id !== pg.id) {
          edges.push({ from: `pg:${pg.id}`, to: `pg:${target.id}`, kind: 'wikilink' });
        }
      }
    });

    // Compute node degrees
    for (const e of edges) {
      const a = nodes.find((n) => n.id === e.from);
      const b = nodes.find((n) => n.id === e.to);
      if (a) a.degree += 1;
      if (b) b.degree += 1;
    }

    const filteredNodes = nodes.filter((n) => {
      if (filterKind === 'tags' && n.kind === 'notebook') return false;
      if (!query.trim()) return true;
      return n.label.toLowerCase().includes(query.toLowerCase());
    });
    const visibleSet = new Set(filteredNodes.map((n) => n.id));
    const filteredEdges = edges.filter((e) => visibleSet.has(e.from) && visibleSet.has(e.to));

    return { nodes: filteredNodes, edges: filteredEdges };
  }, [notebooks, pages, filterKind, query]);

  const selectedNode = graph.nodes.find((n) => n.id === selectedNodeId) || null;
  const connectedEdges = useMemo(
    () => (selectedNode ? graph.edges.filter((e) => e.from === selectedNode.id || e.to === selectedNode.id) : []),
    [graph.edges, selectedNode]
  );

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--folio-bg)]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--folio-border)] bg-[var(--folio-surface)] px-6 py-4">
        <div>
          <h2 className="font-editorial text-2xl font-semibold">Knowledge Graph</h2>
          <p className="text-xs text-[var(--folio-ink-muted)]">
            {notebooks.length} notebooks · {pages.length} pages · {graph.edges.filter((e) => e.kind === 'wikilink').length} bidirectional wikilinks
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[var(--folio-ink-subtle)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter nodes..."
              className="rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[var(--folio-accent)]"
            />
          </div>

          <div className="flex items-center rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-0.5 text-xs">
            {[
              { id: 'all' as const, label: 'All Nodes' },
              { id: 'pages' as const, label: 'Notes & Links' },
              { id: 'tags' as const, label: 'Tags & Pages' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterKind(f.id)}
                className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                  filterKind === f.id ? 'bg-[var(--folio-surface)] text-[var(--folio-ink)] shadow-xs' : 'text-[var(--folio-ink-muted)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-1.5 py-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, z - 0.15))}
              className="p-0.5 text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]"
              aria-label="Zoom out graph"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono-tabular w-10 text-center text-[11px]">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.8, z + 0.15))}
              className="p-0.5 text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]"
              aria-label="Zoom in graph"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="relative flex flex-1 overflow-hidden">
        <div className="flex-1 overflow-auto p-6">
          <svg
            viewBox="0 0 960 620"
            className="mx-auto h-full max-h-[640px] w-full max-w-[1000px] rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)]"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
          >
            {graph.edges.map((edge, idx) => {
              const a = graph.nodes.find((n) => n.id === edge.from);
              const b = graph.nodes.find((n) => n.id === edge.to);
              if (!a || !b) return null;
              const isHighlighted = selectedNode && (edge.from === selectedNode.id || edge.to === selectedNode.id);
              return (
                <line
                  key={idx}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={
                    edge.kind === 'wikilink'
                      ? '#1E3A8A'
                      : edge.kind === 'tag'
                      ? '#9A3412'
                      : 'rgba(120,120,115,0.28)'
                  }
                  strokeWidth={isHighlighted ? 2.2 : edge.kind === 'wikilink' ? 1.8 : 1}
                  strokeDasharray={edge.kind === 'tag' ? '4 3' : undefined}
                  opacity={selectedNode && !isHighlighted ? 0.18 : 0.85}
                />
              );
            })}

            {graph.nodes.map((node) => {
              const isSel = selectedNode?.id === node.id;
              const radius = node.kind === 'notebook' ? 12 : node.kind === 'page' ? 8 : 6;
              const fill =
                node.kind === 'notebook' ? '#141412' : node.kind === 'page' ? '#1E3A8A' : '#9A3412';
              return (
                <g
                  key={node.id}
                  className="cursor-pointer"
                  onClick={() => setSelectedNodeId(node.id)}
                  onDoubleClick={() => {
                    if (node.notebookId && node.pageId) {
                      onOpenPage(node.notebookId, node.pageId);
                    }
                  }}
                >
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={isSel ? radius + 3 : radius}
                    fill={fill}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                  <text
                    x={node.x}
                    y={node.y + radius + 14}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={isSel ? 600 : 500}
                    fill="currentColor"
                    className="select-none"
                  >
                    {node.label.length > 26 ? `${node.label.slice(0, 24)}…` : node.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Node Detail Rail */}
        <div className="w-72 shrink-0 border-l border-[var(--folio-border)] bg-[var(--folio-surface)] p-4 text-xs">
          <div className="mb-3 flex items-center gap-1.5 font-medium text-[var(--folio-ink-muted)]">
            <Filter className="h-3.5 w-3.5" /> Graph Legend & Inspector
          </div>
          <div className="mb-4 space-y-1.5 border-b border-[var(--folio-border)] pb-4 text-[11px] text-[var(--folio-ink-muted)]">
            <div className="flex items-center justify-between">
              <span>Notebook</span>
              <span className="h-2.5 w-2.5 rounded-full bg-[#141412]" />
            </div>
            <div className="flex items-center justify-between">
              <span>Page Note</span>
              <span className="h-2.5 w-2.5 rounded-full bg-[#1E3A8A]" />
            </div>
            <div className="flex items-center justify-between">
              <span>Tag Cluster</span>
              <span className="h-2.5 w-2.5 rounded-full bg-[#9A3412]" />
            </div>
          </div>

          {selectedNode ? (
            <div className="space-y-3">
              <div>
                <div className="text-[11px] capitalize text-[var(--folio-ink-subtle)]">{selectedNode.kind}</div>
                <div className="font-editorial text-base font-semibold">{selectedNode.label}</div>
                <div className="font-mono-tabular mt-1 text-[11px] text-[var(--folio-ink-muted)]">
                  {connectedEdges.length} direct connections
                </div>
              </div>

              {selectedNode.notebookId && selectedNode.pageId && (
                <button
                  type="button"
                  onClick={() => onOpenPage(selectedNode.notebookId!, selectedNode.pageId!)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[var(--folio-accent)] px-3 py-2 text-xs font-medium text-white"
                >
                  Open Page in Studio
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}

              <div className="border-t border-[var(--folio-border)] pt-3">
                <div className="mb-2 text-[11px] font-medium text-[var(--folio-ink-muted)]">Connected Nodes</div>
                <div className="space-y-1.5">
                  {connectedEdges.map((edge, idx) => {
                    const otherId = edge.from === selectedNode.id ? edge.to : edge.from;
                    const other = graph.nodes.find((n) => n.id === otherId);
                    if (!other) return null;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedNodeId(other.id)}
                        className="flex w-full items-center justify-between rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-1.5 text-left hover:border-[var(--folio-accent)]"
                      >
                        <span className="truncate">{other.label}</span>
                        <span className="text-[10px] capitalize text-[var(--folio-ink-subtle)]">{edge.kind}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-[11px] leading-relaxed text-[var(--folio-ink-muted)]">
              Click any node to inspect its bidirectional links, or double-click a page node to open it in the Writing Studio.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
