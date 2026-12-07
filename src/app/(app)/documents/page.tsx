"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Eye, FileImage, FileText, Folder, History, Upload } from "lucide-react";
import { useData, useStore } from "@/lib/store";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { userName } from "@/lib/selectors";
import { addDocument } from "@/lib/actions";
import type { DocumentRecord, DocumentType, EntityRef } from "@/lib/types";
import { PageHeader, Panel } from "@/components/common";
import { DataTable, type Column } from "@/components/data-table";
import { Field, Select, TextInput } from "@/components/kit";
import { MemberPicker } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { DOC_TYPE, DocTabs } from "./tabs";

export default function DocumentsPage() {
  const data = useData();
  const update = useStore((s) => s.update);
  const userId = useStore((s) => s.userId);
  const [folder, setFolder] = useState<string>("");
  const [scope, setScope] = useState<EntityRef | null>(null);
  const [upload, setUpload] = useState(false);
  const [viewId, setViewId] = useState<string>();
  const [file, setFile] = useState<File | null>(null);
  const [f, setF] = useState({ title: "", type: "cnic" as DocumentType, memberId: "", plotId: "", landId: "", tags: "" });
  const verRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const m = q.get("member"), l = q.get("land");
    if (m) setScope({ kind: "member", id: m });
    else if (l) setScope({ kind: "land", id: l });
  }, []);

  const label = (r: EntityRef) => r.kind === "member" ? data.members.find((m) => m.id === r.id)?.name : r.kind === "plot" ? `Plot ${data.plots.find((p) => p.id === r.id)?.plotNo}` : r.kind === "land" ? data.land.find((l) => l.id === r.id)?.code : r.kind === "case" ? data.cases.find((c) => c.id === r.id)?.caseNo : r.id;
  const rows = useMemo(() => data.documents.filter((d) => (!folder || d.type === folder) && (!scope || d.links.some((l) => l.kind === scope.kind && l.id === scope.id))), [data.documents, folder, scope]);
  const counts = useMemo(() => { const c: Record<string, number> = {}; for (const d of data.documents) c[d.type] = (c[d.type] ?? 0) + 1; return c; }, [data.documents]);
  const doc = data.documents.find((d) => d.id === viewId);
  const memberPlots = data.plots.filter((p) => p.memberId === f.memberId);

  const save = () => {
    if (!file) { toast.error("Choose a file"); return; }
    const links: EntityRef[] = [];
    if (f.memberId) links.push({ kind: "member", id: f.memberId });
    if (f.plotId) links.push({ kind: "plot", id: f.plotId });
    if (f.landId) links.push({ kind: "land", id: f.landId });
    const url = URL.createObjectURL(file);
    let id = "";
    update((d) => { id = addDocument(d, { title: f.title || file.name, type: f.type, links, tags: f.tags.split(",").map((t) => t.trim()).filter(Boolean), versions: [{ version: 1, fileName: file.name, sizeKb: Math.max(1, Math.round(file.size / 1024)), uploadedBy: userId, uploadedAt: new Date().toISOString() }] }, url).id; }, { action: "Created", entity: "document", entityId: "new", summary: `Uploaded ${file.name}` });
    toast.success("Document uploaded", { description: "Demo note: the file stays in this browser tab only." });
    setUpload(false); setFile(null); setViewId(id);
  };
  const newVersion = (fl: File) => {
    if (!doc) return;
    const url = URL.createObjectURL(fl);
    update((d) => { const x = d.documents.find((y) => y.id === doc.id)!; x.versions.push({ version: x.versions.length + 1, fileName: fl.name, sizeKb: Math.max(1, Math.round(fl.size / 1024)), uploadedBy: userId, uploadedAt: new Date().toISOString(), url }); }, { action: "Updated", entity: "document", entityId: doc.id, summary: `New version of ${doc.docNo}` });
    toast.success(`Version ${doc.versions.length + 1} uploaded`);
  };

  const columns: Column<DocumentRecord>[] = [
    { key: "no", header: "Doc no.", cell: (d) => <span className="font-mono text-xs">{d.docNo}</span>, sort: (d) => d.docNo, csv: (d) => d.docNo },
    { key: "title", header: "Title", cell: (d) => <div className="flex items-center gap-2"><FileText className="size-4 shrink-0 text-muted-foreground" /><span className="font-medium">{d.title}</span></div>, sort: (d) => d.title, csv: (d) => d.title },
    { key: "type", header: "Folder", cell: (d) => DOC_TYPE[d.type], sort: (d) => d.type, csv: (d) => DOC_TYPE[d.type] },
    { key: "links", header: "Linked to", cell: (d) => <span className="line-clamp-1 max-w-[220px] text-muted-foreground">{d.links.map(label).join(", ") || "—"}</span>, csv: (d) => d.links.map(label).join("; ") },
    { key: "ver", header: "Ver.", cell: (d) => `v${d.versions.length}`, sort: (d) => d.versions.length, align: "right" },
    { key: "date", header: "Updated", cell: (d) => fmtDate(d.versions.at(-1)!.uploadedAt), sort: (d) => d.versions.at(-1)!.uploadedAt, csv: (d) => fmtDate(d.versions.at(-1)!.uploadedAt) },
  ];
  const latest = doc?.versions.at(-1);
  const isImg = latest?.url && /\.(png|jpe?g|gif|webp)$/i.test(latest.fileName);

  return (
    <>
      <PageHeader title="Documents" description="Scanned CNICs, agreements, Fards, allotment letters and NOCs, linked to members, plots and land." actions={<Button onClick={() => { setF({ title: "", type: "cnic", memberId: scope?.kind === "member" ? scope.id : "", plotId: "", landId: scope?.kind === "land" ? scope.id : "", tags: "" }); setUpload(true); }}><Upload /> Upload</Button>} />
      <DocTabs />
      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <nav className="space-y-0.5">
          <button onClick={() => setFolder("")} className={cn("flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-sm", !folder ? "bg-muted font-medium" : "hover:bg-muted/60")}><Folder className="size-4" /> All documents <span className="ml-auto text-xs text-muted-foreground">{data.documents.length}</span></button>
          {Object.entries(DOC_TYPE).map(([k, v]) => <button key={k} onClick={() => setFolder(k)} className={cn("flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-sm", folder === k ? "bg-muted font-medium" : "hover:bg-muted/60")}><Folder className="size-4 text-muted-foreground" /> {v} <span className="ml-auto text-xs text-muted-foreground">{counts[k] ?? 0}</span></button>)}
        </nav>
        <div>
          {scope && <div className="mb-3 flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-sm">Showing documents for <b>{label(scope)}</b><button className="ml-auto text-xs text-primary hover:underline" onClick={() => setScope(null)}>Show all</button></div>}
          <DataTable rows={rows} columns={columns} search={(d) => `${d.docNo} ${d.title} ${d.tags.join(" ")} ${d.links.map(label).join(" ")} ${d.versions.map((v) => v.fileName).join(" ")}`} onRowClick={(d) => setViewId(d.id)} exportName="documents" initialSort={{ key: "date", dir: "desc" }} />
        </div>
      </div>

      <Dialog open={upload} onOpenChange={setUpload}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Upload document</DialogTitle><DialogDescription>Scanned image or PDF. Link it to whoever it belongs to.</DialogDescription></DialogHeader>
          <div className="grid gap-3">
            <label className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed p-5 text-center text-sm hover:bg-muted/40">
              <Upload className="size-5 text-muted-foreground" />{file ? <span className="font-medium">{file.name} · {Math.round(file.size / 1024)} KB</span> : <span className="text-muted-foreground">Click to choose a file</span>}
              <input type="file" className="sr-only" accept="image/*,application/pdf" onChange={(e) => { const x = e.target.files?.[0] ?? null; setFile(x); if (x && !f.title) setF({ ...f, title: x.name.replace(/\.[^.]+$/, "") }); }} />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Title"><TextInput value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
              <Field label="Folder"><Select value={f.type} onChange={(v) => setF({ ...f, type: v as DocumentType })}>{Object.entries(DOC_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
              <Field label="Member" className="sm:col-span-2"><MemberPicker value={f.memberId || undefined} onChange={(id) => setF({ ...f, memberId: id, plotId: "" })} /></Field>
              <Field label="Plot"><Select value={f.plotId} onChange={(v) => setF({ ...f, plotId: v })}><option value="">None</option>{memberPlots.map((p) => <option key={p.id} value={p.id}>{p.plotNo}</option>)}</Select></Field>
              <Field label="Land parcel"><Select value={f.landId} onChange={(v) => setF({ ...f, landId: v })}><option value="">None</option>{data.land.map((l) => <option key={l.id} value={l.id}>{l.code} · {l.mauza}</option>)}</Select></Field>
              <Field label="Tags (comma separated)" className="sm:col-span-2"><TextInput value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} /></Field>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setUpload(false)}>Cancel</Button><Button onClick={save} disabled={!file}>Upload</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!doc} onOpenChange={(o) => !o && setViewId(undefined)}>
        {doc && latest && (
          <DialogContent className="sm:max-w-3xl">
            <DialogHeader><DialogTitle>{doc.title}</DialogTitle><DialogDescription>{doc.docNo} · {DOC_TYPE[doc.type]} · {doc.links.map(label).join(", ") || "Not linked"}</DialogDescription></DialogHeader>
            <div className="grid gap-4 md:grid-cols-[1fr_240px]">
              <div className="flex min-h-72 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
                {latest.url ? (isImg ? <img src={latest.url} alt={doc.title} className="max-h-96 object-contain" /> : <iframe src={latest.url} title={doc.title} className="h-96 w-full" />) : (
                  <div className="text-center text-sm text-muted-foreground"><FileImage className="mx-auto mb-2 size-10" />{latest.fileName}<br /><span className="text-xs">Seeded record. The scan itself is not part of the demo.</span></div>
                )}
              </div>
              <Panel title="Versions" action={<Button size="xs" variant="outline" onClick={() => verRef.current?.click()}><History /> New version</Button>} bodyClassName="p-0">
                <input ref={verRef} type="file" className="sr-only" onChange={(e) => { const x = e.target.files?.[0]; if (x) newVersion(x); e.target.value = ""; }} />
                <ul className="divide-y text-xs">{[...doc.versions].reverse().map((v) => <li key={v.version} className="px-4 py-2"><div className="flex items-center justify-between font-medium">v{v.version}{v.url && <a href={v.url} target="_blank" rel="noreferrer" className="text-primary" aria-label="Open"><Eye className="size-3.5" /></a>}</div><div className="truncate text-muted-foreground">{v.fileName} · {v.sizeKb} KB</div><div className="text-muted-foreground">{userName(data, v.uploadedBy)} · {fmtDateTime(v.uploadedAt)}</div></li>)}</ul>
              </Panel>
            </div>
            {doc.tags.length > 0 && <div className="flex flex-wrap gap-1.5">{doc.tags.map((t) => <span key={t} className="rounded-full bg-muted px-2 py-0.5 text-xs">{t}</span>)}</div>}
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
