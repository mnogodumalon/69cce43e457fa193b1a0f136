import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format, addDays } from 'date-fns';
import { de } from 'date-fns/locale';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { StatusBadge } from '@/components/StatusBadge';
import { SkateboardAnmeldungDialog } from '@/components/dialogs/SkateboardAnmeldungDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { LivingAppsService } from '@/services/livingAppsService';
import type { SkateboardAnmeldung } from '@/types/app';
import { LOOKUP_OPTIONS } from '@/types/app';
import {
  IconArrowRight,
  IconCheck,
  IconPlus,
  IconTrash,
  IconAlertTriangle,
  IconUsers,
  IconRefresh,
  IconIceSkating,
} from '@tabler/icons-react';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const KURS_OPTIONS = LOOKUP_OPTIONS['skateboard_anmeldung']?.kurs_auswahl ?? [];

const KURS_DESCRIPTIONS: Record<string, string> = {
  grundkurs: 'Für absolute Neueinsteiger ohne Vorkenntnisse',
  aufbaukurs: 'Für Einsteiger mit Grundkenntnissen',
  tricks_technik: 'Tricks und Techniken für Fortgeschrittene',
  freestyle: 'Freies Training für Profis',
  offenes_training: 'Offenes Training für alle Level',
};

const WIZARD_STEPS = [
  { label: 'Kurs & Datum' },
  { label: 'Teilnehmer' },
  { label: 'Zusammenfassung' },
];

// ---------------------------------------------------------------------------
// Local participant type (tracked in state after creation)
// ---------------------------------------------------------------------------

interface LocalParticipant {
  record_id: string;
  vorname?: string;
  nachname?: string;
  erfahrungslevel?: { key: string; label: string };
  skateboard_vorhanden?: boolean;
  datenschutz?: boolean;
}

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

function todayPlusSevenDays(): string {
  return format(addDays(new Date(), 7), 'yyyy-MM-dd');
}

function formatDateDE(dateStr: string): string {
  try {
    return format(new Date(dateStr + 'T00:00:00'), 'dd. MMMM yyyy', { locale: de });
  } catch {
    return dateStr;
  }
}

function getKursLabel(key: string): string {
  return KURS_OPTIONS.find(o => o.key === key)?.label ?? key;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function GruppenAnmeldungPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Wizard step (1-based to match IntentWizardShell)
  const [step, setStep] = useState<number>(() => {
    const urlStep = parseInt(searchParams.get('step') ?? '', 10);
    if (urlStep >= 1 && urlStep <= 3) return urlStep;
    return 1;
  });

  // Step 0 (step 1) state
  const [selectedKursKey, setSelectedKursKey] = useState<string>(() => searchParams.get('kursKey') ?? '');
  const [kursDatum, setKursDatum] = useState<string>(() => searchParams.get('kursDatum') ?? todayPlusSevenDays());

  // Step 1 (step 2) state
  const [participants, setParticipants] = useState<LocalParticipant[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);

  // Sync URL params when step/kurs/datum change
  useEffect(() => {
    const params = new URLSearchParams();
    if (step > 1) params.set('step', String(step));
    if (selectedKursKey) params.set('kursKey', selectedKursKey);
    if (kursDatum) params.set('kursDatum', kursDatum);
    setSearchParams(params, { replace: true });
  }, [step, selectedKursKey, kursDatum, setSearchParams]);

  // Auto-advance to step 2 if URL params pre-filled both kursKey and kursDatum
  useEffect(() => {
    const urlKursKey = searchParams.get('kursKey');
    const urlKursDatum = searchParams.get('kursDatum');
    const urlStep = parseInt(searchParams.get('step') ?? '', 10);
    if (urlKursKey && urlKursDatum && !(urlStep >= 2)) {
      setStep(2);
    }
  // Run only on mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Derived
  const canProceedStep1 = selectedKursKey !== '' && kursDatum !== '';
  const canProceedStep2 = participants.length > 0;

  const defaultValuesForDialog = useMemo<SkateboardAnmeldung['fields'] | undefined>(() => {
    if (!selectedKursKey && !kursDatum) return undefined;
    const result: SkateboardAnmeldung['fields'] = {};
    if (selectedKursKey) {
      // defaultValues expects LookupValue object for lookup fields in the dialog
      const opt = KURS_OPTIONS.find(o => o.key === selectedKursKey);
      if (opt) result.kurs_auswahl = opt;
    }
    if (kursDatum) result.kursdatum = kursDatum;
    return result;
  }, [selectedKursKey, kursDatum]);

  // Summary stats
  const withBoard = participants.filter(p => p.skateboard_vorhanden).length;
  const withoutBoard = participants.filter(p => !p.skateboard_vorhanden).length;
  const missingDatenschutz = participants.filter(p => !p.datenschutz).length;

  const levelCounts = useMemo(() => {
    const counts: Record<string, { label: string; count: number }> = {};
    for (const p of participants) {
      if (p.erfahrungslevel) {
        const k = p.erfahrungslevel.key;
        if (!counts[k]) counts[k] = { label: p.erfahrungslevel.label, count: 0 };
        counts[k].count++;
      } else {
        if (!counts['unbekannt']) counts['unbekannt'] = { label: 'Nicht angegeben', count: 0 };
        counts['unbekannt'].count++;
      }
    }
    return Object.values(counts);
  }, [participants]);

  // Handlers
  const handleAddParticipant = async (fields: SkateboardAnmeldung['fields']) => {
    const result = await LivingAppsService.createSkateboardAnmeldungEntry(fields as Parameters<typeof LivingAppsService.createSkateboardAnmeldungEntry>[0]);
    const entries = Object.entries(result as Record<string, SkateboardAnmeldung>);
    if (entries.length > 0) {
      const [rid, rec] = entries[0];
      setParticipants(prev => [...prev, { record_id: rid, ...rec.fields }]);
    } else {
      // Fallback: store from submitted fields (lookup fields still as objects here)
      setParticipants(prev => [
        ...prev,
        {
          record_id: Date.now().toString(),
          vorname: fields.vorname,
          nachname: fields.nachname,
          erfahrungslevel: typeof fields.erfahrungslevel === 'object' && fields.erfahrungslevel !== null
            ? (fields.erfahrungslevel as { key: string; label: string })
            : undefined,
          skateboard_vorhanden: fields.skateboard_vorhanden,
          datenschutz: fields.datenschutz,
        },
      ]);
    }
  };

  const handleRemoveParticipant = (recordId: string) => {
    setParticipants(prev => prev.filter(p => p.record_id !== recordId));
  };

  const handleReset = () => {
    setSelectedKursKey('');
    setKursDatum(todayPlusSevenDays());
    setParticipants([]);
    setStep(1);
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <IntentWizardShell
      title="Gruppen-Anmeldung"
      subtitle="Mehrere Teilnehmer für einen Kurs auf einmal anmelden"
      steps={WIZARD_STEPS}
      currentStep={step}
      onStepChange={setStep}
    >
      {/* ===== STEP 1: Kurs & Datum ===== */}
      {step === 1 && (
        <div className="space-y-6">
          {/* Course grid */}
          <div>
            <h2 className="text-base font-semibold mb-3">Kurs auswählen</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {KURS_OPTIONS.map(opt => {
                const isSelected = selectedKursKey === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setSelectedKursKey(opt.key)}
                    className={`
                      relative text-left rounded-2xl border-2 p-4 transition-all focus:outline-none
                      ${isSelected
                        ? 'border-primary bg-primary/5 shadow-md'
                        : 'border-border bg-card hover:border-primary/40 hover:bg-secondary/50'
                      }
                    `}
                  >
                    {isSelected && (
                      <span className="absolute top-3 right-3 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                        <IconCheck size={12} stroke={3} className="text-primary-foreground" />
                      </span>
                    )}
                    <div className="flex items-start gap-3">
                      <div className={`mt-0.5 w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isSelected ? 'bg-primary/15' : 'bg-secondary'}`}>
                        <IconIceSkating size={20} stroke={1.5} className={isSelected ? 'text-primary' : 'text-muted-foreground'} />
                      </div>
                      <div className="min-w-0">
                        <p className={`font-semibold text-sm leading-snug truncate ${isSelected ? 'text-primary' : 'text-foreground'}`}>
                          {opt.label}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                          {KURS_DESCRIPTIONS[opt.key] ?? ''}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date picker */}
          <div>
            <h2 className="text-base font-semibold mb-2">Gewünschtes Kursdatum</h2>
            <Input
              type="date"
              value={kursDatum}
              onChange={e => setKursDatum(e.target.value)}
              className="max-w-xs"
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end pt-2">
            <Button
              disabled={!canProceedStep1}
              onClick={() => setStep(2)}
              className="gap-2"
            >
              Weiter zu Teilnehmern
              <IconArrowRight size={16} stroke={2} />
            </Button>
          </div>
        </div>
      )}

      {/* ===== STEP 2: Teilnehmer hinzufügen ===== */}
      {step === 2 && (
        <div className="space-y-5">
          {/* Context bar */}
          <Card className="overflow-hidden">
            <CardContent className="p-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <div className="flex items-center gap-2 min-w-0">
                  <IconIceSkating size={18} stroke={1.5} className="text-primary shrink-0" />
                  <span className="font-semibold truncate">{getKursLabel(selectedKursKey)}</span>
                </div>
                <span className="text-muted-foreground text-sm">{formatDateDE(kursDatum)}</span>
                <span className="ml-auto flex items-center gap-1.5 text-sm font-medium text-primary">
                  <IconUsers size={16} stroke={2} />
                  {participants.length} Teilnehmer hinzugefügt
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Participant list */}
          {participants.length > 0 && (
            <div className="space-y-2">
              {participants.map(p => {
                const name = [p.vorname, p.nachname].filter(Boolean).join(' ') || 'Unbekannt';
                return (
                  <div
                    key={p.record_id}
                    className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3 overflow-hidden"
                  >
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <span className="text-xs font-bold text-primary">
                        {name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{name}</p>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        {p.erfahrungslevel && (
                          <StatusBadge statusKey={p.erfahrungslevel.key} label={p.erfahrungslevel.label} />
                        )}
                        <span className={`text-xs ${p.skateboard_vorhanden ? 'text-green-600' : 'text-muted-foreground'}`}>
                          {p.skateboard_vorhanden ? 'Eigenes Board' : 'Kein Board'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveParticipant(p.record_id)}
                      className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      aria-label="Teilnehmer entfernen"
                    >
                      <IconTrash size={16} stroke={1.5} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {participants.length === 0 && (
            <div className="rounded-2xl border border-dashed bg-secondary/30 py-12 flex flex-col items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-secondary flex items-center justify-center">
                <IconUsers size={22} stroke={1.5} className="text-muted-foreground" />
              </div>
              <div className="text-center">
                <p className="font-medium text-foreground">Noch keine Teilnehmer</p>
                <p className="text-sm text-muted-foreground mt-0.5">Füge den ersten Teilnehmer hinzu</p>
              </div>
            </div>
          )}

          {/* Add button */}
          <Button
            variant="outline"
            className="w-full gap-2"
            onClick={() => setDialogOpen(true)}
          >
            <IconPlus size={16} stroke={2} />
            Teilnehmer hinzufügen
          </Button>

          <SkateboardAnmeldungDialog
            open={dialogOpen}
            onClose={() => setDialogOpen(false)}
            onSubmit={async (fields) => {
              await handleAddParticipant(fields);
            }}
            defaultValues={defaultValuesForDialog}
            enablePhotoScan={true}
            enablePhotoLocation={false}
          />

          {/* Navigation */}
          <div className="flex items-center justify-between pt-2 gap-3 flex-wrap">
            <Button variant="ghost" onClick={() => setStep(1)} className="gap-1">
              Zurück
            </Button>
            <div className="flex items-center gap-2">
              {!canProceedStep2 && (
                <Button variant="ghost" onClick={() => setStep(3)} className="text-muted-foreground text-sm">
                  Überspringen
                </Button>
              )}
              <Button
                disabled={!canProceedStep2}
                onClick={() => setStep(3)}
                className="gap-2"
              >
                Weiter zur Zusammenfassung
                <IconArrowRight size={16} stroke={2} />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ===== STEP 3: Zusammenfassung ===== */}
      {step === 3 && (
        <div className="space-y-6">
          {/* Success header */}
          <div className="rounded-2xl bg-primary/5 border border-primary/20 p-6 flex flex-col items-center text-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-primary/15 flex items-center justify-center">
              <IconCheck size={28} stroke={2.5} className="text-primary" />
            </div>
            <div>
              <p className="text-3xl font-bold text-primary">{participants.length}</p>
              <p className="text-base font-semibold text-foreground mt-0.5">
                {participants.length === 1 ? 'Teilnehmer angemeldet' : 'Teilnehmer angemeldet'}
              </p>
            </div>
            <div className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{getKursLabel(selectedKursKey)}</span>
              {' · '}
              {formatDateDE(kursDatum)}
            </div>
          </div>

          {/* Stats grid */}
          <div className="grid grid-cols-2 gap-3">
            <Card className="overflow-hidden">
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-1">Mit eigenem Board</p>
                <p className="text-2xl font-bold text-foreground">{withBoard}</p>
              </CardContent>
            </Card>
            <Card className="overflow-hidden">
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-1">Board wird benötigt</p>
                <p className="text-2xl font-bold text-foreground">{withoutBoard}</p>
              </CardContent>
            </Card>
          </div>

          {/* Level breakdown */}
          {levelCounts.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold mb-2">Erfahrungslevel</h3>
              <div className="space-y-2">
                {levelCounts.map(lc => (
                  <div key={lc.label} className="flex items-center gap-3">
                    <StatusBadge statusKey={lc.label.toLowerCase()} label={lc.label} />
                    <span className="ml-auto text-sm font-medium text-foreground">{lc.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Datenschutz warning */}
          {missingDatenschutz > 0 && (
            <div className="rounded-xl bg-yellow-50 border border-yellow-200 dark:bg-yellow-950/20 dark:border-yellow-800 p-4 flex items-start gap-3">
              <IconAlertTriangle size={18} stroke={2} className="text-yellow-600 dark:text-yellow-400 shrink-0 mt-0.5" />
              <p className="text-sm text-yellow-800 dark:text-yellow-300">
                <span className="font-semibold">{missingDatenschutz} {missingDatenschutz === 1 ? 'Teilnehmer hat' : 'Teilnehmer haben'}</span> die Datenschutzerklärung noch nicht bestätigt.
              </p>
            </div>
          )}

          {/* Participant list */}
          {participants.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold mb-2">Alle Teilnehmer</h3>
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-secondary/50 border-b">
                      <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Name</th>
                      <th className="text-left px-4 py-2.5 font-medium text-muted-foreground hidden sm:table-cell">Level</th>
                      <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Board</th>
                      <th className="text-left px-4 py-2.5 font-medium text-muted-foreground hidden sm:table-cell">Datenschutz</th>
                    </tr>
                  </thead>
                  <tbody>
                    {participants.map((p, idx) => {
                      const name = [p.vorname, p.nachname].filter(Boolean).join(' ') || 'Unbekannt';
                      return (
                        <tr key={p.record_id} className={idx % 2 === 0 ? 'bg-card' : 'bg-secondary/20'}>
                          <td className="px-4 py-3 font-medium truncate max-w-[140px]">{name}</td>
                          <td className="px-4 py-3 hidden sm:table-cell">
                            {p.erfahrungslevel
                              ? <StatusBadge statusKey={p.erfahrungslevel.key} label={p.erfahrungslevel.label} />
                              : <span className="text-muted-foreground text-xs">—</span>
                            }
                          </td>
                          <td className="px-4 py-3">
                            {p.skateboard_vorhanden
                              ? <span className="text-green-600 dark:text-green-400 font-medium text-xs">Ja</span>
                              : <span className="text-muted-foreground text-xs">Nein</span>
                            }
                          </td>
                          <td className="px-4 py-3 hidden sm:table-cell">
                            {p.datenschutz
                              ? <span className="text-green-600 dark:text-green-400 font-medium text-xs">Bestätigt</span>
                              : <span className="text-yellow-600 dark:text-yellow-400 text-xs">Ausstehend</span>
                            }
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
            <Button
              variant="outline"
              onClick={handleReset}
              className="gap-2"
            >
              <IconRefresh size={16} stroke={2} />
              Neue Gruppe anmelden
            </Button>
            <a href="#/" className="sm:ml-auto">
              <Button variant="ghost" className="w-full sm:w-auto gap-2">
                Zum Dashboard
              </Button>
            </a>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
