import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { StatusBadge } from '@/components/StatusBadge';
import { SkateboardAnmeldungDialog } from '@/components/dialogs/SkateboardAnmeldungDialog';
import { Button } from '@/components/ui/button';
import { LivingAppsService } from '@/services/livingAppsService';
import type { SkateboardAnmeldung } from '@/types/app';
import {
  IconAlertCircle,
  IconCalendar,
  IconCheck,
  IconChevronRight,
  IconClipboardList,
  IconPencil,
  IconRefresh,
  IconSkull,
  IconUsers,
  IconX,
} from '@tabler/icons-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface GroupInfo {
  groupId: string;
  kursKey: string;
  kursLabel: string;
  datum: string | null;
  records: SkateboardAnmeldung[];
}

type FilterMode = 'alle' | 'probleme' | 'datenschutz' | 'notfall';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDatum(datum: string | null): string {
  if (!datum) return 'Ohne Datum';
  try {
    return format(parseISO(datum), 'dd.MM.yyyy', { locale: de });
  } catch {
    return datum;
  }
}

function buildGroupId(kursKey: string | undefined, datum: string | undefined | null): string {
  return `${kursKey ?? 'kein-kurs'}|${datum ?? 'kein-datum'}`;
}

function hasIssue(fields: SkateboardAnmeldung['fields']): boolean {
  return !fields.datenschutz || !fields.notfall_telefon;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function KursVorbereitungPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // ── State ──────────────────────────────────────────────────────────────────
  const [step, setStep] = useState<number>(1);
  const [records, setRecords] = useState<SkateboardAnmeldung[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(
    searchParams.get('groupId') ?? null
  );

  const [filterMode, setFilterMode] = useState<FilterMode>('alle');
  const [editRecord, setEditRecord] = useState<SkateboardAnmeldung | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [kursBereit, setKursBereit] = useState(false);

  // ── Fetch data ─────────────────────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await LivingAppsService.getSkateboardAnmeldung();
      const arr: SkateboardAnmeldung[] = Object.entries(result).map(([record_id, rec]) => ({
        ...(rec as Omit<SkateboardAnmeldung, 'record_id'>),
        record_id,
      }));
      setRecords(arr);
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // ── Deep-link: init step + groupId from URL on mount ──────────────────────
  useEffect(() => {
    const urlStep = parseInt(searchParams.get('step') ?? '', 10);
    const urlGroupId = searchParams.get('groupId');
    if (urlGroupId) {
      setSelectedGroupId(urlGroupId);
      if (urlStep >= 1 && urlStep <= 3) {
        setStep(urlStep);
      } else {
        setStep(2);
      }
    } else if (urlStep >= 1 && urlStep <= 3) {
      setStep(urlStep);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Sync URL params when step / groupId changes ───────────────────────────
  useEffect(() => {
    const params = new URLSearchParams(searchParams);
    if (step > 1) {
      params.set('step', String(step));
    } else {
      params.delete('step');
    }
    if (selectedGroupId) {
      params.set('groupId', selectedGroupId);
    } else {
      params.delete('groupId');
    }
    setSearchParams(params, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, selectedGroupId]);

  // ── Groups ─────────────────────────────────────────────────────────────────
  const groups = useMemo<GroupInfo[]>(() => {
    const map = new Map<string, GroupInfo>();
    for (const rec of records) {
      const kursKey = rec.fields.kurs_auswahl?.key;
      const kursLabel = rec.fields.kurs_auswahl?.label ?? 'Unbekannter Kurs';
      const datum = rec.fields.kursdatum ?? null;
      const gid = buildGroupId(kursKey, datum);
      if (!map.has(gid)) {
        map.set(gid, { groupId: gid, kursKey: kursKey ?? '', kursLabel, datum, records: [] });
      }
      map.get(gid)!.records.push(rec);
    }
    return Array.from(map.values()).sort((a, b) => {
      if (!a.datum && !b.datum) return 0;
      if (!a.datum) return 1;
      if (!b.datum) return -1;
      return a.datum.localeCompare(b.datum);
    });
  }, [records]);

  // ── Selected group ─────────────────────────────────────────────────────────
  const selectedGroup = useMemo<GroupInfo | null>(() => {
    if (!selectedGroupId) return null;
    return groups.find(g => g.groupId === selectedGroupId) ?? null;
  }, [groups, selectedGroupId]);

  // ── Participants for step 1 ────────────────────────────────────────────────
  const participants = useMemo<SkateboardAnmeldung[]>(() => {
    return selectedGroup?.records ?? [];
  }, [selectedGroup]);

  const filteredParticipants = useMemo<SkateboardAnmeldung[]>(() => {
    switch (filterMode) {
      case 'probleme':
        return participants.filter(r => hasIssue(r.fields));
      case 'datenschutz':
        return participants.filter(r => !r.fields.datenschutz);
      case 'notfall':
        return participants.filter(r => !r.fields.notfall_telefon);
      default:
        return participants;
    }
  }, [participants, filterMode]);

  const problemCount = useMemo(
    () => participants.filter(r => hasIssue(r.fields)).length,
    [participants]
  );

  // ── Step handlers ──────────────────────────────────────────────────────────
  function handleSelectGroup(gid: string) {
    setSelectedGroupId(gid);
  }

  function goToStep2() {
    if (!selectedGroupId) return;
    setStep(2);
  }

  function goToStep3() {
    setStep(3);
  }

  function resetWizard() {
    setSelectedGroupId(null);
    setFilterMode('alle');
    setKursBereit(false);
    setStep(1);
  }

  // ── Edit participant ───────────────────────────────────────────────────────
  function openEdit(rec: SkateboardAnmeldung) {
    setEditRecord(rec);
    setDialogOpen(true);
  }

  async function handleEditSubmit(fields: SkateboardAnmeldung['fields']) {
    if (!editRecord) return;
    await LivingAppsService.updateSkateboardAnmeldungEntry(editRecord.record_id, fields);
    setRecords(prev =>
      prev.map(r =>
        r.record_id === editRecord.record_id ? { ...r, fields: { ...r.fields, ...fields } } : r
      )
    );
    setDialogOpen(false);
    setEditRecord(null);
  }

  // ── Stats for step 2 ───────────────────────────────────────────────────────
  const total = participants.length;
  const datenschutzOk = participants.filter(r => r.fields.datenschutz).length;
  const notfallOk = participants.filter(r => !!r.fields.notfall_telefon).length;
  const gesundheitCount = participants.filter(r => !!r.fields.gesundheitliche_hinweise).length;
  const mitBoard = participants.filter(r => r.fields.skateboard_vorhanden).length;
  const ohneBoard = total - mitBoard;

  const levelDistribution = useMemo<{ key: string; label: string; count: number }[]>(() => {
    const map = new Map<string, { label: string; count: number }>();
    for (const r of participants) {
      const lv = r.fields.erfahrungslevel;
      if (!lv) continue;
      const prev = map.get(lv.key);
      if (prev) {
        prev.count += 1;
      } else {
        map.set(lv.key, { label: lv.label, count: 1 });
      }
    }
    return Array.from(map.entries())
      .map(([key, v]) => ({ key, label: v.label, count: v.count }))
      .sort((a, b) => b.count - a.count);
  }, [participants]);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <IntentWizardShell
      title="Kurs-Vorbereitung"
      subtitle="Kursliste prüfen und Probleme beheben"
      steps={[
        { label: 'Kursdatum wählen' },
        { label: 'Teilnehmer prüfen' },
        { label: 'Zusammenfassung' },
      ]}
      currentStep={step}
      onStepChange={setStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* ── STEP 1: Kursdatum wählen ─────────────────────────────────────── */}
      {step === 1 && (
        <div className="space-y-4">
          {groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
              <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center">
                <IconClipboardList size={26} className="text-muted-foreground" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-1">Keine Kursdaten vorhanden</h3>
                <p className="text-sm text-muted-foreground max-w-xs">
                  Es sind noch keine Anmeldungen vorhanden. Erstelle zuerst Anmeldungen.
                </p>
              </div>
              <a
                href="#/skateboard-anmeldung"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                Zu den Anmeldungen
                <IconChevronRight size={14} />
              </a>
            </div>
          ) : (
            <>
              <EntitySelectStep
                items={groups.map(g => {
                  const withIssue = g.records.filter(r => hasIssue(r.fields)).length;
                  const mB = g.records.filter(r => r.fields.skateboard_vorhanden).length;
                  const oB = g.records.length - mB;
                  return {
                    id: g.groupId,
                    title: `${g.kursLabel} — ${formatDatum(g.datum)}`,
                    subtitle: `${g.records.length} Anmeldung${g.records.length !== 1 ? 'en' : ''}`,
                    status:
                      withIssue > 0
                        ? { key: 'offen', label: `${withIssue} Problem${withIssue !== 1 ? 'e' : ''}` }
                        : { key: 'bestaetigt', label: 'Alles OK' },
                    stats: [
                      { label: 'Mit Board', value: mB },
                      { label: 'Ohne Board', value: oB },
                    ],
                    icon: <IconCalendar size={20} className="text-primary" />,
                  };
                })}
                onSelect={handleSelectGroup}
                searchPlaceholder="Kurs oder Datum suchen..."
                emptyIcon={<IconCalendar size={32} />}
                emptyText="Keine Kurse gefunden."
              />

              <div className="flex justify-end pt-2">
                <Button
                  onClick={goToStep2}
                  disabled={!selectedGroupId}
                  className="gap-2"
                >
                  Weiter
                  <IconChevronRight size={16} />
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── STEP 2: Teilnehmer prüfen ────────────────────────────────────── */}
      {step === 2 && selectedGroup && (
        <div className="space-y-4">
          {/* Sticky header */}
          <div className="bg-card border rounded-xl p-4 flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Ausgewählter Kurs</p>
              <p className="font-semibold text-sm truncate">
                {selectedGroup.kursLabel} — {formatDatum(selectedGroup.datum)}
              </p>
              <p className="text-xs text-muted-foreground">{participants.length} Teilnehmer</p>
            </div>
            {problemCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-destructive/10 text-destructive text-sm font-semibold shrink-0">
                <IconAlertCircle size={14} stroke={2.5} />
                {problemCount} Problem{problemCount !== 1 ? 'e' : ''}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-green-100 text-green-700 text-sm font-semibold shrink-0">
                <IconCheck size={14} stroke={2.5} />
                Keine Probleme
              </span>
            )}
          </div>

          {/* Filter row */}
          <div className="flex gap-2 flex-wrap">
            {(
              [
                { key: 'alle', label: 'Alle' },
                { key: 'probleme', label: 'Mit Problemen' },
                { key: 'datenschutz', label: 'Datenschutz fehlt' },
                { key: 'notfall', label: 'Kein Notfallkontakt' },
              ] as { key: FilterMode; label: string }[]
            ).map(f => (
              <button
                key={f.key}
                onClick={() => setFilterMode(f.key)}
                className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  filterMode === f.key
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-accent'
                }`}
              >
                {f.label}
                {f.key === 'alle' && ` (${participants.length})`}
                {f.key === 'probleme' && ` (${participants.filter(r => hasIssue(r.fields)).length})`}
                {f.key === 'datenschutz' && ` (${participants.filter(r => !r.fields.datenschutz).length})`}
                {f.key === 'notfall' && ` (${participants.filter(r => !r.fields.notfall_telefon).length})`}
              </button>
            ))}
          </div>

          {/* Participant cards */}
          <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
            {filteredParticipants.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground text-sm">
                Keine Teilnehmer in dieser Kategorie.
              </div>
            ) : (
              filteredParticipants.map(rec => {
                const f = rec.fields;
                const name = [f.vorname, f.nachname].filter(Boolean).join(' ') || '(Kein Name)';
                const noDataenschutz = !f.datenschutz;
                const noNotfall = !f.notfall_telefon;
                const hasGesundheit = !!f.gesundheitliche_hinweise;

                return (
                  <div
                    key={rec.record_id}
                    className="bg-card border rounded-xl p-4 flex flex-col sm:flex-row sm:items-start gap-3 overflow-hidden"
                  >
                    <div className="flex-1 min-w-0 space-y-2">
                      {/* Name + level */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm">{name}</span>
                        {f.erfahrungslevel && (
                          <StatusBadge
                            statusKey={f.erfahrungslevel.key}
                            label={f.erfahrungslevel.label}
                          />
                        )}
                      </div>

                      {/* Board */}
                      <div className="flex items-center gap-1.5 text-xs">
                        {f.skateboard_vorhanden ? (
                          <span className="flex items-center gap-1 text-green-700">
                            <IconCheck size={13} stroke={2.5} />
                            Eigenes Board
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <IconX size={13} stroke={2.5} />
                            Kein Board
                          </span>
                        )}
                      </div>

                      {/* Issue indicators */}
                      <div className="flex flex-wrap gap-2">
                        {noDataenschutz && (
                          <span className="inline-flex items-center gap-1 text-xs text-destructive font-medium">
                            <IconAlertCircle size={12} stroke={2.5} />
                            Datenschutz fehlt
                          </span>
                        )}
                        {noNotfall && (
                          <span className="inline-flex items-center gap-1 text-xs text-amber-600 font-medium">
                            <IconSkull size={12} stroke={2.5} />
                            Kein Notfallkontakt
                          </span>
                        )}
                        {hasGesundheit && (
                          <span className="inline-flex items-center gap-1 text-xs text-amber-600 font-medium">
                            <IconAlertCircle size={12} stroke={2} />
                            Gesundheitl. Hinweis
                          </span>
                        )}
                        {!noDataenschutz && !noNotfall && !hasGesundheit && (
                          <span className="inline-flex items-center gap-1 text-xs text-green-600 font-medium">
                            <IconCheck size={12} stroke={2.5} />
                            Keine Probleme
                          </span>
                        )}
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEdit(rec)}
                      className="shrink-0 gap-1.5"
                    >
                      <IconPencil size={14} />
                      Bearbeiten
                    </Button>
                  </div>
                );
              })
            )}
          </div>

          {/* Navigation */}
          <div className="flex justify-between pt-2">
            <Button variant="outline" onClick={() => setStep(1)} className="gap-1.5">
              Zurück
            </Button>
            <Button onClick={goToStep3} className="gap-2">
              Weiter zur Zusammenfassung
              <IconChevronRight size={16} />
            </Button>
          </div>
        </div>
      )}

      {/* ── STEP 3: Kurszusammenfassung ──────────────────────────────────── */}
      {step === 3 && selectedGroup && (
        <div className="space-y-4">
          {/* Header */}
          <div className="bg-card border rounded-xl p-4">
            <p className="text-xs text-muted-foreground mb-1">Kurs</p>
            <p className="font-semibold">
              {selectedGroup.kursLabel} — {formatDatum(selectedGroup.datum)}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">{total} Teilnehmer gesamt</p>
          </div>

          {/* Checklist */}
          <div className="bg-card border rounded-xl p-4 space-y-3">
            <h3 className="font-semibold text-sm">Checkliste</h3>

            <div className="flex items-center gap-3">
              {datenschutzOk === total ? (
                <IconCheck size={18} className="text-green-600 shrink-0" stroke={2.5} />
              ) : (
                <IconX size={18} className="text-destructive shrink-0" stroke={2.5} />
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium">Alle Datenschutzerklärungen vorhanden</p>
                <p className="text-xs text-muted-foreground">
                  {datenschutzOk} von {total} bestätigt
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {notfallOk === total ? (
                <IconCheck size={18} className="text-green-600 shrink-0" stroke={2.5} />
              ) : (
                <IconX size={18} className="text-destructive shrink-0" stroke={2.5} />
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium">Alle Notfallkontakte vorhanden</p>
                <p className="text-xs text-muted-foreground">
                  {notfallOk} von {total} ausgefüllt
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-base shrink-0">ℹ️</span>
              <div className="min-w-0">
                <p className="text-sm font-medium">Gesundheitliche Hinweise</p>
                <p className="text-xs text-muted-foreground">
                  {gesundheitCount} Teilnehmer {gesundheitCount === 1 ? 'hat' : 'haben'} Hinweise angegeben
                </p>
              </div>
            </div>
          </div>

          {/* Equipment summary */}
          <div className="bg-card border rounded-xl p-4 space-y-2">
            <h3 className="font-semibold text-sm mb-3">Ausrüstung</h3>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Bringen eigenes Board</span>
              <span className="font-semibold">{mitBoard}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Brauchen ein Board</span>
              <span className="font-semibold text-amber-600">{ohneBoard}</span>
            </div>
          </div>

          {/* Level distribution */}
          {levelDistribution.length > 0 && (
            <div className="bg-card border rounded-xl p-4 space-y-2">
              <h3 className="font-semibold text-sm mb-3">Level-Verteilung</h3>
              {levelDistribution.map(lv => (
                <div key={lv.key} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <StatusBadge statusKey={lv.key} label={lv.label} />
                  </div>
                  <span className="font-semibold shrink-0">
                    {lv.count} Teilnehmer
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-3 pt-2">
            {kursBereit ? (
              <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-green-100 text-green-700 font-semibold text-sm">
                <IconCheck size={18} stroke={2.5} />
                Kurs ist bereit!
              </div>
            ) : (
              <Button onClick={() => setKursBereit(true)} className="gap-2 w-full">
                <IconClipboardList size={16} />
                Kurs vorbereiten
              </Button>
            )}

            <div className="flex gap-3 flex-wrap">
              <Button
                variant="outline"
                onClick={resetWizard}
                className="gap-1.5 flex-1"
              >
                <IconRefresh size={15} />
                Anderen Kurs vorbereiten
              </Button>
              <a
                href="#/"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border text-sm font-medium hover:bg-accent transition-colors"
              >
                <IconUsers size={15} />
                Zum Dashboard
              </a>
            </div>

            <Button
              variant="ghost"
              onClick={() => setStep(2)}
              className="gap-1.5 text-muted-foreground"
            >
              Zurück zur Teilnehmerliste
            </Button>
          </div>
        </div>
      )}

      {/* ── Edit dialog ──────────────────────────────────────────────────── */}
      <SkateboardAnmeldungDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setEditRecord(null);
        }}
        onSubmit={handleEditSubmit}
        defaultValues={editRecord?.fields}
      />
    </IntentWizardShell>
  );
}
