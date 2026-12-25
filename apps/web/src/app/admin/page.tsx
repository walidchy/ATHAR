"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck, Database, FileCheck, Play, Activity, CheckCircle2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function AdminPage() {
  const { user, loading, hasRole } = useAuth();
  const [tab, setTab] = useState<"overview" | "sources" | "courses" | "eval" | "audit">("overview");
  const [overview, setOverview] = useState<any>(null);
  const [sources, setSources] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [crafts, setCrafts] = useState<any[]>([]);
  const [audit, setAudit] = useState<any[]>([]);
  const [evalResult, setEvalResult] = useState<any>(null);
  const [msg, setMsg] = useState("");

  // New source form
  const [srcTitle, setSrcTitle] = useState("");
  const [srcCraftId, setSrcCraftId] = useState("");
  const [srcRights, setSrcRights] = useState("AUTHORIZED_PROCESSING");
  const [srcUrl, setSrcUrl] = useState("");
  const [srcTranscript, setSrcTranscript] = useState("");

  const loadAll = useCallback(() => {
    apiFetch("/admin/overview").then(setOverview).catch(() => {});
    apiFetch<any[]>("/sources").then(setSources).catch(() => {});
    apiFetch<any[]>("/courses?status=all").then(setCourses).catch(() => {});
    apiFetch<any[]>("/crafts").then((c) => {
      setCrafts(c);
      if (c[0] && !srcCraftId) setSrcCraftId(c[0].id);
    }).catch(() => {});
    if (hasRole("admin")) {
      apiFetch<any[]>("/admin/audit").then(setAudit).catch(() => {});
    }
  }, [hasRole, srcCraftId]);

  useEffect(() => {
    if (user && hasRole("admin", "reviewer")) loadAll();
  }, [user, hasRole, loadAll]);

  if (loading) return <div className="mx-auto max-w-6xl px-4 py-16 text-sm">Loading...</div>;
  if (!user || !hasRole("admin", "reviewer")) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold">Restricted Administration Area</h1>
        <p className="text-sm text-[var(--athar-ink-muted)]">Sign in as a Reviewer or Administrator to manage sources, reviews, and AI evaluation.</p>
        <Link href="/login" className="athar-btn-primary inline-block rounded-md px-5 py-2.5 text-sm font-semibold">Sign in</Link>
      </div>
    );
  }

  const createSource = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    try {
      const res = await apiFetch("/sources", {
        method: "POST",
        body: JSON.stringify({
          title: srcTitle,
          craft_id: srcCraftId,
          original_url: srcUrl,
          rights_status: srcRights,
          allow_processing: srcRights !== "EMBED_ONLY" && srcRights !== "RESTRICTED",
          transcript_text: srcTranscript,
        }),
      });
      setMsg(`Registered source '${res.title}' (${res.rights_status}).`);
      setSrcTitle(""); setSrcUrl(""); setSrcTranscript("");
      loadAll();
    } catch (err: any) {
      setMsg(`Error: ${err.message}`);
    }
  };

  const ingestSource = async (sourceId: string) => {
    setMsg("Running ingestion pipeline...");
    try {
      const r = await apiFetch(`/ingestion/jobs?source_id=${sourceId}&sync=true`, { method: "POST" });
      setMsg(`Ingestion ${r.status} (${r.progress_percent}%).`);
      loadAll();
    } catch (err: any) {
      setMsg(`Blocked/Failed: ${err.message}`);
    }
  };

  const generateDraft = async (sourceId: string, craftId: string) => {
    try {
      const r = await apiFetch("/ingestion/generate-course", {
        method: "POST",
        body: JSON.stringify({ source_id: sourceId, craft_id: craftId }),
      });
      setMsg(`Draft course created (${r.status}) — open Review tab to approve & publish.`);
      loadAll();
    } catch (err: any) {
      setMsg(`Error: ${err.message}`);
    }
  };

  const approveAndPublish = async (courseId: string) => {
    try {
      const r = await apiFetch(`/courses/${courseId}/review`, {
        method: "POST",
        body: JSON.stringify({
          decision: "approved",
          notes: "Approved via ATHAR Review Studio",
          safety_verified: true,
          citations_verified: true,
          publish: true,
        }),
      });
      setMsg(`Course status updated to ${r.status}.`);
      loadAll();
    } catch (err: any) {
      setMsg(`Error: ${err.message}`);
    }
  };

  const runEval = async () => {
    setMsg("Running live retrieval evaluation...");
    const r = await apiFetch("/admin/evaluation/run", { method: "POST" });
    setEvalResult(r);
    setMsg("Evaluation complete (computed live from indexed database chunks).");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--athar-terracotta)]">
            Governance & Intelligence Operations
          </p>
          <h1 className="text-3xl font-bold">Admin & Content Review Studio</h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["overview", "sources", "courses", "eval", "audit"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize border ${
                tab === t ? "bg-[var(--athar-atlas)] text-white border-[var(--athar-atlas)]" : "border-[var(--athar-border)]"
              }`}
            >
              {t === "eval" ? "AI Evaluation" : t === "courses" ? "Review Studio" : t}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className="rounded-md border border-[var(--athar-atlas)]/40 bg-[var(--athar-atlas)]/10 px-4 py-2.5 text-xs">
          {msg}
        </div>
      )}

      {tab === "overview" && overview && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Registered Users", val: overview.users_count },
            { label: "Published Courses", val: overview.courses_published },
            { label: "Pending Reviews", val: overview.courses_pending_review },
            { label: "Registered Sources", val: overview.sources_count },
            { label: "Rights-Blocked Sources", val: overview.sources_blocked },
            { label: "Indexed RAG Chunks", val: overview.knowledge_chunks },
            { label: "Knowledge Graph Edges", val: overview.knowledge_edges },
            { label: "AI Requests Logged", val: overview.ai_requests_total },
            { label: "Est. AI Cost (USD)", val: `$${overview.ai_estimated_cost_usd}` },
            { label: "Workshop Sessions", val: overview.workshop_sessions },
            { label: "Saved Projects", val: overview.workshop_projects_saved },
            { label: "Failed Ingestion Jobs", val: overview.ingestion_jobs_failed },
          ].map((m) => (
            <div key={m.label} className="athar-card p-5 space-y-1">
              <p className="text-xs text-[var(--athar-ink-muted)]">{m.label}</p>
              <p className="text-2xl font-bold font-mono">{m.val}</p>
            </div>
          ))}
        </div>
      )}

      {tab === "sources" && (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          <form onSubmit={createSource} className="lg:col-span-5 athar-card p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold flex items-center gap-1.5"><Database className="h-4 w-4 text-[var(--athar-atlas)]" /> Register Authorized Source</h2>
            <input required value={srcTitle} onChange={(e) => setSrcTitle(e.target.value)} placeholder="Source title" className="w-full rounded-md border border-[var(--athar-border)] bg-[var(--athar-bg)] px-3 py-2" />
            <select value={srcCraftId} onChange={(e) => setSrcCraftId(e.target.value)} className="w-full rounded-md border border-[var(--athar-border)] bg-[var(--athar-bg)] px-3 py-2">
              {crafts.map((c) => <option key={c.id} value={c.id}>{c.name_en}</option>)}
            </select>
            <select value={srcRights} onChange={(e) => setSrcRights(e.target.value)} className="w-full rounded-md border border-[var(--athar-border)] bg-[var(--athar-bg)] px-3 py-2">
              <option value="AUTHORIZED_PROCESSING">AUTHORIZED_PROCESSING</option>
              <option value="AUTHORIZED_TRANSCRIPT">AUTHORIZED_TRANSCRIPT</option>
              <option value="PUBLIC_DOMAIN">PUBLIC_DOMAIN</option>
              <option value="EMBED_ONLY">EMBED_ONLY (blocks AI)</option>
              <option value="REVIEW_REQUIRED">REVIEW_REQUIRED (blocks AI)</option>
            </select>
            <input value={srcUrl} onChange={(e) => setSrcUrl(e.target.value)} placeholder="Optional HTTPS reference URL (SSRF-checked)" className="w-full rounded-md border border-[var(--athar-border)] bg-[var(--athar-bg)] px-3 py-2" />
            <textarea rows={4} value={srcTranscript} onChange={(e) => setSrcTranscript(e.target.value)} placeholder="Optional authorized transcript paragraphs..." className="w-full rounded-md border border-[var(--athar-border)] bg-[var(--athar-bg)] px-3 py-2" />
            <button type="submit" className="athar-btn-primary w-full rounded-md py-2 font-semibold">Register Source</button>
          </form>

          <div className="lg:col-span-7 athar-card p-5 space-y-3 overflow-x-auto">
            <h2 className="text-sm font-bold">Source Registry ({sources.length})</h2>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--athar-border)] text-[var(--athar-ink-muted)]">
                <tr>
                  <th className="py-2 pr-3">Title</th>
                  <th className="py-2 pr-3">Rights</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--athar-border)]">
                {sources.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-3 font-medium">{s.title}</td>
                    <td className="py-2.5 pr-3"><span className="rounded bg-[var(--athar-surface-muted)] px-1.5 py-0.5 text-[10px] font-mono">{s.rights_status}</span></td>
                    <td className="py-2.5 pr-3">{s.processing_status}</td>
                    <td className="py-2.5 flex gap-1.5">
                      <button onClick={() => ingestSource(s.id)} className="athar-btn-outline rounded px-2 py-1 text-[10px] font-semibold inline-flex items-center gap-1">
                        <Play className="h-3 w-3" /> Ingest
                      </button>
                      {s.processing_status === "processed" && s.craft_id && (
                        <button onClick={() => generateDraft(s.id, s.craft_id)} className="athar-btn-primary rounded px-2 py-1 text-[10px] font-semibold">
                          Draft Course
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "courses" && (
        <div className="athar-card p-5 space-y-3 overflow-x-auto">
          <h2 className="text-sm font-bold flex items-center gap-1.5"><FileCheck className="h-4 w-4 text-[var(--athar-atlas)]" /> Content Review Studio</h2>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--athar-border)] text-[var(--athar-ink-muted)]">
              <tr>
                <th className="py-2 pr-3">Course</th>
                <th className="py-2 pr-3">Craft</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Version</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--athar-border)]">
              {courses.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 pr-3 font-medium">{c.title}</td>
                  <td className="py-2.5 pr-3">{c.craft_name}</td>
                  <td className="py-2.5 pr-3"><span className="rounded bg-[var(--athar-surface-muted)] px-2 py-0.5 font-mono text-[10px]">{c.status}</span></td>
                  <td className="py-2.5 pr-3">v{c.version}</td>
                  <td className="py-2.5">
                    {c.status !== "published" ? (
                      <button onClick={() => approveAndPublish(c.id)} className="athar-btn-primary rounded px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" /> Approve & Publish
                      </button>
                    ) : (
                      <Link href={`/courses/${c.slug}`} className="text-[var(--athar-atlas)] underline">View Live</Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "eval" && (
        <div className="athar-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold flex items-center gap-2"><Activity className="h-5 w-5 text-[var(--athar-atlas)]" /> Live Retrieval Evaluation</h2>
              <p className="text-xs text-[var(--athar-ink-muted)]">Measures real Recall@3, MRR, and Citation Validity against `content/fixtures/eval_dataset.json`.</p>
            </div>
            <button onClick={runEval} className="athar-btn-primary rounded-md px-4 py-2 text-xs font-semibold">Run Evaluation Now</button>
          </div>
          {evalResult && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-lg bg-[var(--athar-surface-muted)] p-4">
                  <p className="text-xs text-[var(--athar-ink-muted)]">Recall@{evalResult.k}</p>
                  <p className="text-2xl font-mono font-bold">{(evalResult.recall_at_k * 100).toFixed(1)}%</p>
                </div>
                <div className="rounded-lg bg-[var(--athar-surface-muted)] p-4">
                  <p className="text-xs text-[var(--athar-ink-muted)]">Mean Reciprocal Rank</p>
                  <p className="text-2xl font-mono font-bold">{evalResult.mrr}</p>
                </div>
                <div className="rounded-lg bg-[var(--athar-surface-muted)] p-4">
                  <p className="text-xs text-[var(--athar-ink-muted)]">Citation Validity</p>
                  <p className="text-2xl font-mono font-bold">{(evalResult.citation_validity * 100).toFixed(1)}%</p>
                </div>
              </div>
              <ul className="divide-y divide-[var(--athar-border)] text-xs">
                {evalResult.cases.map((cs: any) => (
                  <li key={cs.id} className="py-2 flex justify-between gap-4">
                    <span><strong>{cs.id}:</strong> {cs.query}</span>
                    <span className={cs.hit ? "text-[var(--athar-success)] font-semibold" : "text-[var(--athar-danger)] font-semibold"}>
                      {cs.hit ? `HIT (rank ${cs.rank})` : "MISS"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {tab === "audit" && (
        <div className="athar-card p-5 space-y-3 overflow-x-auto">
          <h2 className="text-sm font-bold flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-[var(--athar-atlas)]" /> Security & Audit Trail</h2>
          {audit.length === 0 ? (
            <p className="text-xs text-[var(--athar-ink-muted)]">Admin privileges required or no audit records yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--athar-border)] text-[var(--athar-ink-muted)]">
                <tr><th className="py-2 pr-3">Action</th><th className="py-2 pr-3">Entity</th><th className="py-2">Timestamp</th></tr>
              </thead>
              <tbody className="divide-y divide-[var(--athar-border)]">
                {audit.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-3 font-mono">{a.action}</td>
                    <td className="py-2 pr-3">{a.entity_type} {a.entity_id ? `(${a.entity_id.slice(0, 8)})` : ""}</td>
                    <td className="py-2 text-[var(--athar-ink-muted)]">{new Date(a.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
