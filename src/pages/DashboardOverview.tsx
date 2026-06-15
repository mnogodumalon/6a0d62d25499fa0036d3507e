import { useDashboardData } from '@/hooks/useDashboardData';
import type { Beispieleingabe } from '@/types/app';
import { LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { BeispieleingabeDialog } from '@/components/dialogs/BeispieleingabeDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { StatCard } from '@/components/StatCard';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconSearch, IconPlus, IconPencil, IconTrash,
  IconUsers, IconMail, IconPhone, IconCalendar, IconTag
} from '@tabler/icons-react';

const APPGROUP_ID = '6a0d62d25499fa0036d3507e';
const REPAIR_ENDPOINT = '/claude/build/repair';

const KATEGORIE_OPTIONS = LOOKUP_OPTIONS['beispieleingabe']?.['kategorie'] ?? [];

const KATEGORIE_COLORS: Record<string, string> = {
  option_a: 'bg-blue-100 text-blue-700',
  option_b: 'bg-green-100 text-green-700',
  option_c: 'bg-purple-100 text-purple-700',
};

export default function DashboardOverview() {
  const { beispieleingabe, loading, error, fetchAll } = useDashboardData();

  const [search, setSearch] = useState('');
  const [activeKategorie, setActiveKategorie] = useState<string>('alle');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<Beispieleingabe | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Beispieleingabe | null>(null);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return beispieleingabe.filter(r => {
      const matchSearch =
        !q ||
        (r.fields.vorname ?? '').toLowerCase().includes(q) ||
        (r.fields.nachname ?? '').toLowerCase().includes(q) ||
        (r.fields.email ?? '').toLowerCase().includes(q) ||
        (r.fields.telefon ?? '').toLowerCase().includes(q);
      const matchKat =
        activeKategorie === 'alle' ||
        (r.fields.kategorie as any)?.key === activeKategorie;
      return matchSearch && matchKat;
    });
  }, [beispieleingabe, search, activeKategorie]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { alle: beispieleingabe.length };
    for (const opt of KATEGORIE_OPTIONS) {
      map[opt.key] = beispieleingabe.filter(r => (r.fields.kategorie as any)?.key === opt.key).length;
    }
    return map;
  }, [beispieleingabe]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await LivingAppsService.deleteBeispieleingabeEntry(deleteTarget.record_id);
    setDeleteTarget(null);
    fetchAll();
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Kontakte</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{beispieleingabe.length} Einträge gesamt</p>
        </div>
        <Button onClick={() => { setEditRecord(null); setDialogOpen(true); }}>
          <IconPlus size={16} className="mr-1.5 shrink-0" />
          Neuer Kontakt
        </Button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Gesamt"
          value={String(beispieleingabe.length)}
          description="Alle Kontakte"
          icon={<IconUsers size={18} className="text-muted-foreground" />}
        />
        {KATEGORIE_OPTIONS.map(opt => (
          <StatCard
            key={opt.key}
            title={opt.label}
            value={String(counts[opt.key] ?? 0)}
            description="Kontakte"
            icon={<IconTag size={18} className="text-muted-foreground" />}
          />
        ))}
      </div>

      {/* Search + Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <IconSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground shrink-0" />
          <Input
            placeholder="Suche nach Name, E-Mail, Telefon…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveKategorie('alle')}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${activeKategorie === 'alle' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
          >
            Alle ({counts['alle']})
          </button>
          {KATEGORIE_OPTIONS.map(opt => (
            <button
              key={opt.key}
              onClick={() => setActiveKategorie(opt.key)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${activeKategorie === opt.key ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
            >
              {opt.label} ({counts[opt.key] ?? 0})
            </button>
          ))}
        </div>
      </div>

      {/* Contact Cards */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <IconUsers size={48} className="text-muted-foreground" stroke={1.5} />
          <p className="text-muted-foreground text-sm">
            {search ? 'Keine Treffer für deine Suche.' : 'Noch keine Kontakte vorhanden.'}
          </p>
          {!search && (
            <Button size="sm" onClick={() => { setEditRecord(null); setDialogOpen(true); }}>
              <IconPlus size={14} className="mr-1" />
              Ersten Kontakt anlegen
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(r => (
            <ContactCard
              key={r.record_id}
              record={r}
              onEdit={() => { setEditRecord(r); setDialogOpen(true); }}
              onDelete={() => setDeleteTarget(r)}
            />
          ))}
        </div>
      )}

      {/* Dialog */}
      <BeispieleingabeDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSubmit={async (fields) => {
          if (editRecord) {
            await LivingAppsService.updateBeispieleingabeEntry(editRecord.record_id, fields);
          } else {
            await LivingAppsService.createBeispieleingabeEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editRecord?.fields}
        recordId={editRecord?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Beispieleingabe']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Beispieleingabe']}
      />

      {/* Delete Confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        title="Kontakt löschen"
        description={`Soll „${deleteTarget?.fields.vorname ?? ''} ${deleteTarget?.fields.nachname ?? ''}" wirklich gelöscht werden?`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function ContactCard({
  record,
  onEdit,
  onDelete,
}: {
  record: Beispieleingabe;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const f = record.fields;
  const katKey = (f.kategorie as any)?.key ?? '';
  const katLabel = (f.kategorie as any)?.label ?? '';
  const initials = `${(f.vorname ?? '').charAt(0)}${(f.nachname ?? '').charAt(0)}`.toUpperCase();

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden flex flex-col">
      {/* Card Header */}
      <div className="flex items-start gap-3 p-4">
        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 text-primary font-semibold text-sm">
          {initials || <IconUsers size={16} />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-foreground truncate">
            {[f.vorname, f.nachname].filter(Boolean).join(' ') || '—'}
          </p>
          {katLabel && (
            <Badge className={`mt-1 text-xs ${KATEGORIE_COLORS[katKey] ?? 'bg-muted text-muted-foreground'}`}>
              {katLabel}
            </Badge>
          )}
        </div>
        <div className="flex gap-1 shrink-0">
          <button
            onClick={onEdit}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            title="Bearbeiten"
          >
            <IconPencil size={15} />
          </button>
          <button
            onClick={onDelete}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
            title="Löschen"
          >
            <IconTrash size={15} />
          </button>
        </div>
      </div>

      {/* Card Details */}
      <div className="px-4 pb-4 space-y-1.5">
        {f.email && (
          <a
            href={`mailto:${f.email}`}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors min-w-0"
          >
            <IconMail size={14} className="shrink-0" />
            <span className="truncate">{f.email}</span>
          </a>
        )}
        {f.telefon && (
          <a
            href={`tel:${f.telefon}`}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors min-w-0"
          >
            <IconPhone size={14} className="shrink-0" />
            <span className="truncate">{f.telefon}</span>
          </a>
        )}
        {f.geburtsdatum && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <IconCalendar size={14} className="shrink-0" />
            <span>{formatDate(f.geburtsdatum)}</span>
          </div>
        )}
        {f.anmerkungen && (
          <p className="text-sm text-muted-foreground line-clamp-2 mt-1 pt-1 border-t border-border">
            {f.anmerkungen}
          </p>
        )}
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-10 w-full rounded-lg" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet…');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          if (content.startsWith('[DONE]')) { setRepairDone(true); setRepairing(false); }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) setRepairFailed(true);
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte Seite neu laden.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Repariere…' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte Support kontaktieren.</p>}
    </div>
  );
}
