import { ExamCatalog, ExamCategory, ExamDefinition, MedicalExam } from '../types';
import { normalizeSearch } from './labStatus';

/** Examen type d'une catégorie portant ce nom (insensible à la casse et aux accents). */
export function findDefinition(catalog: ExamCatalog, categoryId: string, name: string): ExamDefinition | undefined {
  const key = normalizeSearch(name);
  return catalog.definitions.find((d) => d.categoryId === categoryId && normalizeSearch(d.name) === key);
}

/** Examen type correspondant à un libellé libre (planification, pathologie…), toutes catégories confondues. */
export function findDefinitionByLabel(catalog: ExamCatalog, label: string): ExamDefinition | undefined {
  const key = normalizeSearch(label);
  return key ? catalog.definitions.find((d) => normalizeSearch(d.name) === key) : undefined;
}

/** Catégorie devinée depuis un libellé (« écho… », « radio… », « IRM… », « scanner… »). */
export function guessCategory(categories: ExamCategory[], label: string): ExamCategory | undefined {
  const text = normalizeSearch(label);
  if (!text) return undefined;
  // Une catégorie dont le nom (ou son début, ex. « écho ») apparaît dans le libellé
  return categories.find((c) => {
    const name = normalizeSearch(c.name);
    return text.includes(name) || (name.length > 4 && text.includes(name.slice(0, 4)));
  });
}

/** Passages d'un examen type, du plus récent au plus ancien. */
export function examHistory(exams: MedicalExam[], definitionId: string): MedicalExam[] {
  return exams.filter((e) => e.definitionId === definitionId).sort((a, b) => b.date.localeCompare(a.date));
}

export type ExamGroup = { definition: ExamDefinition; exams: MedicalExam[] };
export type ExamCategoryGroup = { category: ExamCategory; groups: ExamGroup[] };

/**
 * Examens regroupés par catégorie puis par examen type, le passage le plus récent en tête.
 * Catégories et examens types sont triés du plus récemment passé au plus ancien ; ceux jamais passés sont omis.
 * `orphans` : examens sans examen type connu (ancien format, ou catalogue pas encore synchronisé).
 */
export function groupExams(
  exams: MedicalExam[],
  catalog: ExamCatalog,
): { categories: ExamCategoryGroup[]; orphans: MedicalExam[] } {
  const defById = new Map(catalog.definitions.map((d) => [d.id, d]));
  const byDef = new Map<string, MedicalExam[]>();
  const orphans: MedicalExam[] = [];
  for (const e of exams) {
    const def = e.definitionId ? defById.get(e.definitionId) : undefined;
    if (!def) {
      orphans.push(e);
      continue;
    }
    byDef.set(def.id, [...(byDef.get(def.id) ?? []), e]);
  }

  const latest = (list: MedicalExam[]) => list[0]?.date ?? '';
  const categories = catalog.categories
    .map((category) => ({
      category,
      groups: catalog.definitions
        .filter((d) => d.categoryId === category.id && byDef.has(d.id))
        .map((definition) => ({
          definition,
          exams: [...(byDef.get(definition.id) ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
        }))
        .sort((a, b) => latest(b.exams).localeCompare(latest(a.exams))),
    }))
    .filter((c) => c.groups.length > 0)
    .sort((a, b) => latest(b.groups[0].exams).localeCompare(latest(a.groups[0].exams)));

  return { categories, orphans: orphans.sort((a, b) => b.date.localeCompare(a.date)) };
}
