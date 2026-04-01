import { useDashboardData } from '@/hooks/useDashboardData';
import type { SkateboardAnmeldung } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { AI_PHOTO_SCAN } from '@/config/ai-features';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { SkateboardAnmeldungDialog } from '@/components/dialogs/SkateboardAnmeldungDialog';
import { differenceInYears, parseISO } from 'date-fns';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconPencil, IconTrash, IconSearch,
  IconUsers, IconCalendar, IconShieldCheck, IconStar,
  IconMail, IconPhone, IconAlertTriangle, IconClipboardList,
  IconUsersGroup, IconListCheck, IconChevronRight,
} from '@tabler/icons-react';

const APPGROUP_ID = '69cce43e457fa193b1a0f136';
const REPAIR_ENDPOINT = '/claude/build/repair';

const COURSE_OPTIONS = [
  { key: 'all', label: 'Alle Kurse' },
  { key: 'grundkurs', label: 'Grundkurs' },
  { key: 'aufbaukurs', label: 'Aufbaukurs' },
  { key: 'tricks_technik', label: 'Tricks & Technik' },
  { key: 'freestyle', label: 'Freestyle' },
  { key: 'offenes_training', label: 'Offenes Training' },
];

const COURSE_BORDER: Record<string, string> = {
  grundkurs: 'border-l-green-500',
  aufbaukurs: 'border-l-blue-500',
  tricks_technik: 'border-l-amber-500',
  freestyle: 'border-l-purple-500',
  offenes_training: 'border-l-teal-500',
};

const COURSE_BADGE: Record<string, string> = {
  grundkurs: 'bg-green-500/10 text-green-700 dark:text-green-400',
  aufbaukurs: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  tricks_technik: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  freestyle: 'bg-purple-500/10 text-purple-700 dark:text-purple-400',
  offenes_training: 'bg-teal-500/10 text-teal-700 dark:text-teal-400',
};

const LEVEL_BADGE: Record<string, string> = {
  anfaenger: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  einsteiger: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  fortgeschritten: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  profi: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
};

export default function DashboardOverview() {
  const { skateboardAnmeldung, loading, error, fetchAll } = useDashboardData();

  const [search, setSearch] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<SkateboardAnmeldung | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SkateboardAnmeldung | null>(null);

  const filtered = useMemo(() => {
    return skateboardAnmeldung.filter(r => {
      const matchesCourse = selectedCourse === 'all' || r.fields.kurs_auswahl?.key === selectedCourse;
      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        `${r.fields.vorname ?? ''} ${r.fields.nachname ?? ''}`.toLowerCase().includes(q) ||
        (r.fields.email ?? '').toLowerCase().includes(q) ||
        (r.fields.ort ?? '').toLowerCase().includes(q);
      return matchesCourse && matchesSearch;
    });
  }, [skateboardAnmeldung, selectedCourse, search]);

  const courseCounts = useMemo(() => {
    const counts: Record<string, number> = { all: skateboardAnmeldung.length };
    for (const r of skateboardAnmeldung) {
      const key = r.fields.kurs_auswahl?.key ?? 'none';
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  }, [skateboardAnmeldung]);

  const mitBoardCount = useMemo(
    () => skateboardAnmeldung.filter(r => r.fields.skateboard_vorhanden).length,
    [skateboardAnmeldung]
  );

  const datenschutzCount = useMemo(
    () => skateboardAnmeldung.filter(r => r.fields.datenschutz).length,
    [skateboardAnmeldung]
  );

  const upcomingCount = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return skateboardAnmeldung.filter(r => {
      if (!r.fields.kursdatum) return false;
      return parseISO(r.fields.kursdatum) >= today;
    }).length;
  }, [skateboardAnmeldung]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const handleCreate = async (fields: SkateboardAnmeldung['fields']) => {
    await LivingAppsService.createSkateboardAnmeldungEntry(fields);
    fetchAll();
  };

  const handleEdit = async (fields: SkateboardAnmeldung['fields']) => {
    if (!editRecord) return;
    await LivingAppsService.updateSkateboardAnmeldungEntry(editRecord.record_id, fields);
    fetchAll();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await LivingAppsService.deleteSkateboardAnmeldungEntry(deleteTarget.record_id);
    setDeleteTarget(null);
    fetchAll();
  };

  return (
    <div className="space-y-6">
      {/* Workflow-Navigation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a
          href="#/intents/gruppen-anmeldung"
          className="bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-4 group"
        >
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <IconUsersGroup size={20} className="text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground truncate">Gruppe anmelden</p>
            <p className="text-sm text-muted-foreground truncate">Mehrere Teilnehmer auf einmal für einen Kurs registrieren</p>
          </div>
          <IconChevronRight size={18} className="text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
        </a>
        <a
          href="#/intents/kurs-vorbereitung"
          className="bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-4 group"
        >
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <IconListCheck size={20} className="text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground truncate">Kurs vorbereiten</p>
            <p className="text-sm text-muted-foreground truncate">Anmeldungen für ein Kursdatum prüfen und Probleme beheben</p>
          </div>
          <IconChevronRight size={18} className="text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
        </a>
      </div>

      {/* Suchleiste + Neue Anmeldung */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <IconSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground shrink-0" />
          <Input
            placeholder="Name, E-Mail oder Stadt suchen..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button
          onClick={() => { setEditRecord(null); setDialogOpen(true); }}
          className="shrink-0"
        >
          <IconPlus size={16} className="mr-1.5 shrink-0" />
          Neue Anmeldung
        </Button>
      </div>

      {/* Statistiken */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Anmeldungen"
          value={String(skateboardAnmeldung.length)}
          description="Gesamt"
          icon={<IconUsers size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Mit eigenem Board"
          value={String(mitBoardCount)}
          description={`von ${skateboardAnmeldung.length}`}
          icon={<IconStar size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Bevorstehend"
          value={String(upcomingCount)}
          description="Kursdaten ab heute"
          icon={<IconCalendar size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Datenschutz"
          value={String(datenschutzCount)}
          description="bestätigt"
          icon={<IconShieldCheck size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Kursfilter */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {COURSE_OPTIONS.map(opt => (
          <button
            key={opt.key}
            onClick={() => setSelectedCourse(opt.key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors shrink-0 ${
              selectedCourse === opt.key
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/70'
            }`}
          >
            {opt.label}
            <span
              className={`text-xs px-1.5 py-0.5 rounded-full font-semibold ${
                selectedCourse === opt.key
                  ? 'bg-white/20 text-primary-foreground'
                  : 'bg-background text-foreground'
              }`}
            >
              {courseCounts[opt.key] ?? 0}
            </span>
          </button>
        ))}
      </div>

      {/* Anmeldungskarten */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
          <IconClipboardList size={48} className="text-muted-foreground" stroke={1.5} />
          <div>
            <p className="font-medium text-foreground">Keine Anmeldungen gefunden</p>
            <p className="text-sm text-muted-foreground mt-1">
              {search
                ? 'Versuche einen anderen Suchbegriff.'
                : 'Noch keine Anmeldungen für diesen Kurs.'}
            </p>
          </div>
          {!search && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => { setEditRecord(null); setDialogOpen(true); }}
            >
              <IconPlus size={14} className="mr-1 shrink-0" />
              Erste Anmeldung anlegen
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(r => (
            <RegistrationCard
              key={r.record_id}
              record={r}
              onEdit={() => { setEditRecord(r); setDialogOpen(true); }}
              onDelete={() => setDeleteTarget(r)}
            />
          ))}
        </div>
      )}

      {/* Dialoge */}
      <SkateboardAnmeldungDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditRecord(null); }}
        onSubmit={editRecord ? handleEdit : handleCreate}
        defaultValues={editRecord?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['SkateboardAnmeldung']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Anmeldung löschen"
        description={`Soll die Anmeldung von ${deleteTarget?.fields.vorname ?? ''} ${deleteTarget?.fields.nachname ?? ''} wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden.`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function RegistrationCard({
  record,
  onEdit,
  onDelete,
}: {
  record: SkateboardAnmeldung;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { fields } = record;
  const fullName = `${fields.vorname ?? ''} ${fields.nachname ?? ''}`.trim() || '(Kein Name)';
  const age =
    fields.geburtsdatum ? differenceInYears(new Date(), parseISO(fields.geburtsdatum)) : null;
  const courseKey = fields.kurs_auswahl?.key ?? '';
  const levelKey = fields.erfahrungslevel?.key ?? '';
  const borderColor = COURSE_BORDER[courseKey] ?? 'border-l-border';
  const courseBadgeCls = COURSE_BADGE[courseKey] ?? 'bg-muted text-muted-foreground';
  const levelBadgeCls = LEVEL_BADGE[levelKey] ?? 'bg-muted text-muted-foreground';

  return (
    <div
      className={`bg-card rounded-xl border border-l-4 ${borderColor} p-4 flex flex-col gap-3 overflow-hidden`}
    >
      {/* Name + Aktionen */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-foreground truncate">{fullName}</p>
          {age !== null && (
            <p className="text-xs text-muted-foreground">{age} Jahre</p>
          )}
        </div>
        <div className="flex gap-1 shrink-0">
          <button
            onClick={onEdit}
            className="p-1.5 rounded-lg hover:bg-muted transition-colors"
            aria-label="Bearbeiten"
          >
            <IconPencil size={15} className="text-muted-foreground" />
          </button>
          <button
            onClick={onDelete}
            className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors"
            aria-label="Löschen"
          >
            <IconTrash size={15} className="text-muted-foreground" />
          </button>
        </div>
      </div>

      {/* Badges */}
      <div className="flex flex-wrap gap-1.5">
        {fields.kurs_auswahl && (
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${courseBadgeCls}`}>
            {fields.kurs_auswahl.label}
          </span>
        )}
        {fields.erfahrungslevel && (
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${levelBadgeCls}`}>
            {fields.erfahrungslevel.label}
          </span>
        )}
      </div>

      {/* Details */}
      <div className="space-y-1.5 text-sm text-muted-foreground">
        {fields.kursdatum && (
          <div className="flex items-center gap-2">
            <IconCalendar size={14} className="shrink-0" />
            <span className="truncate">{formatDate(fields.kursdatum)}</span>
          </div>
        )}
        {fields.email && (
          <div className="flex items-center gap-2">
            <IconMail size={14} className="shrink-0" />
            <a
              href={`mailto:${fields.email}`}
              className="truncate hover:text-primary transition-colors"
            >
              {fields.email}
            </a>
          </div>
        )}
        {fields.telefon && (
          <div className="flex items-center gap-2">
            <IconPhone size={14} className="shrink-0" />
            <a
              href={`tel:${fields.telefon}`}
              className="truncate hover:text-primary transition-colors"
            >
              {fields.telefon}
            </a>
          </div>
        )}
      </div>

      {/* Fußzeile */}
      <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border text-xs">
        <span
          className={`flex items-center gap-1 ${
            fields.skateboard_vorhanden ? 'text-green-600' : 'text-muted-foreground'
          }`}
        >
          <IconCheck size={12} className="shrink-0" />
          {fields.skateboard_vorhanden ? 'Eigenes Board' : 'Kein Board'}
        </span>
        {fields.gesundheitliche_hinweise && (
          <span className="flex items-center gap-1 text-amber-600">
            <IconAlertTriangle size={12} className="shrink-0" />
            Gesundl. Hinweise
          </span>
        )}
        {!fields.datenschutz && (
          <span className="flex items-center gap-1 text-destructive">
            <IconAlertCircle size={12} className="shrink-0" />
            Datenschutz fehlt
          </span>
        )}
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <div className="flex gap-2">
        {[...Array(6)].map((_, i) => (
          <Skeleton key={i} className="h-8 w-24 rounded-full" />
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => (
          <Skeleton key={i} className="h-48 rounded-xl" />
        ))}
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
    setRepairStatus('Reparatur wird gestartet...');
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
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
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
          <p className="text-sm text-muted-foreground max-w-xs">
            Das Problem wurde behoben. Bitte laden Sie die Seite neu.
          </p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />
          Neu laden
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
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>
          Erneut versuchen
        </Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing ? (
            <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
          ) : (
            <IconTool size={14} className="mr-1" />
          )}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && (
        <p className="text-sm text-destructive">
          Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.
        </p>
      )}
    </div>
  );
}
