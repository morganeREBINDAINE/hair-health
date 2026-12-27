export type ShampooType = 'bebe' | 'sans_sulfate' | 'avec_sulfate' | 'traitant';
/** Moment des démangeaisons par rapport au lavage. */
export type ItchMoment = 'avant' | 'pendant' | 'apres';
/** Délai des démangeaisons survenues après le lavage. */
export type ItchAfterDelay = 'moins_1h' | 'plus_1h';

export interface DailyMedicationItem {
  id?: string;
  name: string;
  taken: boolean;
  dosage: string;
}

export interface MedicationDefinition {
  id: string;
  name: string;
  defaultDosage: string;
  isPrechecked: boolean;
  isActive: boolean;
  category: 'supplement' | 'medication';
  displayOrder: number;
  /** Proposé comme sous-filtre du calendrier (absent des caches antérieurs = affiché). */
  showInCalendar?: boolean;
}

export type FatigueLevel = 'normal' | 'légère' | 'modérée' | 'importante';

export interface DailyLog {
  id?: string;
  date: string; // YYYY-MM-DD
  anxietyScore: number | null; // 0 to 10
  lumpInThroat: boolean; // Boule dans la gorge
  conflictWithHusband: boolean; // Grosses disputes avec mon mari
  conflictNote?: string; // Description de la dispute (optionnel : absent des journaux mis en cache avant la fonctionnalité)
  mentalNote?: string; // Note de la carte « Anxiété & état mental »
  hairLossAmount: number | null; // Chute de cheveux en nombre estimé
  haircutDone: boolean;
  haircutNotes: string; // Plus saisi depuis la note de la carte cheveux, conservé pour l'historique
  hairNote?: string; // Note de la carte « Cheveux & soins »
  hairWashDone: boolean;
  shampooType: ShampooType | null;
  // Démangeaisons lors du lavage (optionnels : absents des journaux mis en cache avant la fonctionnalité)
  itchDone?: boolean;
  itchMoments?: ItchMoment[];
  itchAfterDelay?: ItchAfterDelay | null; // renseigné seulement si « apres » est dans itchMoments
  hennaDone: boolean;
  sleepHours: number | null;
  fatigueLevel: FatigueLevel | null;
  notes?: string; // Ancienne note du jour générale : plus saisie, conservée telle quelle
  medications: DailyMedicationItem[];
  // Suivi menstruel (optionnels : absents des journaux mis en cache avant la fonctionnalité)
  menstrualFlow?: number | null; // 1 à 10, null = pas de règles ce jour-là
  menstrualPain?: boolean | null;
  menstrualNote?: string;
  menstrualEndedAt?: string | null; // « HH:MM » — fin des règles déclarée ce jour-là
  updatedAt?: string;
}

/** Période de règles reconstituée à partir des journaux quotidiens. */
export interface Period {
  start: string; // YYYY-MM-DD
  /** Dernier jour avec flux déclaré. */
  lastFlowDay: string;
  /** Jour où « Plus de règles » a été coché, null si la fin n'est pas déclarée. */
  end: string | null;
}

export interface CyclePrediction {
  nextStart: string;
  windowStart: string;
  windowEnd: string;
  avgCycleLength: number;
  /** Vrai tant qu'il y a moins de 2 cycles complets pour calculer la moyenne. */
  isEstimate: boolean;
}

export type CycleStatus =
  | { kind: 'none' }
  | { kind: 'ongoing'; period: Period; day: number }
  | { kind: 'upcoming'; prediction: CyclePrediction; daysUntil: number }
  | { kind: 'window'; prediction: CyclePrediction }
  | { kind: 'late'; prediction: CyclePrediction; daysLate: number };

export interface LabMarkerDefinition {
  id: string;
  code: string;
  name: string;
  minFunctional: number;
  maxFunctional: number;
  unit: string;
  description: string;
  displayOrder: number;
  hidden?: boolean;
  /** Fréquence de contrôle quand la valeur est dans la norme (6 ou 12 mois). Absent = pas de rappel. */
  recheckMonths?: 6 | 12 | null;
  /** Consignes de prélèvement mises en avant à la planification (ex. « À jeun »). Absent des caches antérieurs. */
  alerts?: string[];
}

export interface LabTestValue {
  markerId: string;
  markerCode: string;
  markerName: string;
  value: number;
  unit: string;
}

export interface LabTest {
  id: string;
  date: string; // YYYY-MM-DD
  notes: string;
  values: Record<string, number>; // markerId -> value
  createdAt?: string;
}

export interface CalendarDaySummary {
  date: string;
  hasLog: boolean;
  anxietyScore: number | null;
  hasLumpInThroat: boolean;
  hasConflict: boolean;
  hairLossAmount: number | null;
  haircutDone: boolean;
  hairWashDone: boolean;
  shampooType: ShampooType | null;
  hennaDone: boolean;
  medsTakenCount: number;
  hasBloodTest: boolean;
}

export type TreatmentType = 'fond' | 'cure';

export interface PlannedBloodTest {
  date: string;
  markerCodes: string[];
}

export interface TreatmentPlan {
  id: string;
  type: TreatmentType;
  name: string;
  description?: string;
  dosage: string;
  startDate: string;
  endDate?: string;
  plannedBloodTest?: PlannedBloodTest;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type CalendarFilterType =
  | 'all'
  | 'haircut'
  | 'wash'
  | 'henna'
  | 'meds'
  | 'anxiety'
  | 'conflict'
  | 'hairLoss'
  | 'bloodTest';

/** Ancien type fixe d'examen, remplacé par les catégories (conservé pour l'historique). */
export type MedicalExamType = 'radio' | 'echographie';

/** Catégorie d'examens (échographie, radio, scanner, IRM…). */
export interface ExamCategory {
  id: string;
  name: string;
}

/** Examen type (ex. « Échographie thyroïdienne ») : relie les passages successifs d'un même examen. */
export interface ExamDefinition {
  id: string;
  categoryId: string;
  name: string;
}

export interface ExamCatalog {
  categories: ExamCategory[];
  definitions: ExamDefinition[];
}

export interface MedicalExam {
  id: string;
  /** Examen type ; null pour un examen antérieur aux catégories non encore repris. */
  definitionId: string | null;
  type?: MedicalExamType | null;
  date: string; // YYYY-MM-DD
  title: string;
  location: string;
  result: string;
  /** Chemin dans le bucket privé « exam-photos ». */
  photoPath: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/** Angles photographiés chaque mois pour suivre l'évolution des cheveux. */
export type HairPhotoAngle = 'right_side' | 'left_side' | 'right_temple' | 'left_temple' | 'back';

/** Série mensuelle de photos des cheveux (une seule par mois). */
export interface HairPhotoSet {
  id: string;
  /** 1er jour du mois suivi, YYYY-MM-01. */
  month: string;
  takenOn: string; // YYYY-MM-DD
  /** Chemins dans le bucket privé « hair-photos » ; null si la photo manque. */
  photos: Record<HairPhotoAngle, string | null>;
}

/** Modifications d'une série : URI locale d'une nouvelle photo, ou null pour retirer l'existante. */
export type HairPhotoChanges = Partial<Record<HairPhotoAngle, string | null>>;

/** Analyses associées à une pathologie ou à un bilan : molécules (par code) et examens (par libellé). */
export interface LinkedAnalyses {
  markerCodes: string[];
  examLabels: string[];
}

/** Pathologie suivie (onglet Traitements). */
export interface Pathology extends LinkedAnalyses {
  id: string;
  title: string;
  /** Une entrée par champ saisi. */
  cause: string[];
  treatment: string[];
  createdAt?: string;
  updatedAt?: string;
}

/** Bilan type réutilisable, ex. « Bilan hormonal » (onglet Bilans). */
export interface CheckupPanel extends LinkedAnalyses {
  id: string;
  title: string;
  /** Une entrée par champ saisi. */
  info: string[];
  createdAt?: string;
  updatedAt?: string;
}

export type CheckupKind = 'blood' | 'exam';

export interface PlannedCheckup {
  id: string;
  kind: CheckupKind;
  date: string; // YYYY-MM-DD
  markerCodes: string[];
  examLabel: string;
  note: string;
  done: boolean;
  createdAt?: string;
  updatedAt?: string;
}
