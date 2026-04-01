// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface SkateboardAnmeldung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    vorname?: string;
    nachname?: string;
    geburtsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    email?: string;
    telefon?: string;
    strasse?: string;
    hausnummer?: string;
    postleitzahl?: string;
    ort?: string;
    erfahrungslevel?: LookupValue;
    skateboard_vorhanden?: boolean;
    kurs_auswahl?: LookupValue;
    kursdatum?: string; // Format: YYYY-MM-DD oder ISO String
    notfall_vorname?: string;
    notfall_nachname?: string;
    notfall_telefon?: string;
    notfall_beziehung?: LookupValue;
    gesundheitliche_hinweise?: string;
    anmerkungen?: string;
    datenschutz?: boolean;
  };
}

export const APP_IDS = {
  SKATEBOARD_ANMELDUNG: '69cce4256e97960b25f2d861',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'skateboard_anmeldung': {
    erfahrungslevel: [{ key: "einsteiger", label: "Einsteiger (Grundkenntnisse)" }, { key: "fortgeschritten", label: "Fortgeschritten" }, { key: "profi", label: "Profi" }, { key: "anfaenger", label: "Anfänger (keine Erfahrung)" }],
    kurs_auswahl: [{ key: "grundkurs", label: "Grundkurs (Anfänger)" }, { key: "aufbaukurs", label: "Aufbaukurs (Einsteiger)" }, { key: "tricks_technik", label: "Tricks & Technik (Fortgeschritten)" }, { key: "freestyle", label: "Freestyle (Profi)" }, { key: "offenes_training", label: "Offenes Training" }],
    notfall_beziehung: [{ key: "elternteil", label: "Elternteil" }, { key: "geschwister", label: "Geschwister" }, { key: "ehepartner", label: "Ehepartner/in" }, { key: "freund", label: "Freund/in" }, { key: "sonstige", label: "Sonstige" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'skateboard_anmeldung': {
    'vorname': 'string/text',
    'nachname': 'string/text',
    'geburtsdatum': 'date/date',
    'email': 'string/email',
    'telefon': 'string/tel',
    'strasse': 'string/text',
    'hausnummer': 'string/text',
    'postleitzahl': 'string/text',
    'ort': 'string/text',
    'erfahrungslevel': 'lookup/radio',
    'skateboard_vorhanden': 'bool',
    'kurs_auswahl': 'lookup/select',
    'kursdatum': 'date/date',
    'notfall_vorname': 'string/text',
    'notfall_nachname': 'string/text',
    'notfall_telefon': 'string/tel',
    'notfall_beziehung': 'lookup/select',
    'gesundheitliche_hinweise': 'string/textarea',
    'anmerkungen': 'string/textarea',
    'datenschutz': 'bool',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateSkateboardAnmeldung = StripLookup<SkateboardAnmeldung['fields']>;