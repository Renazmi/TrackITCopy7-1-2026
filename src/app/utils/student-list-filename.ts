export interface ParsedStudentListFilename {
  sectionCode: string;
  year: number;
  yearLabel: string;
}

const YEAR_LABEL_TO_NUMBER: Record<string, number> = {
  'first year': 1,
  'second year': 2,
  'third year': 3,
  'fourth year': 4,
};

const NUMBER_TO_YEAR_LABEL: Record<number, string> = {
  1: 'First Year',
  2: 'Second Year',
  3: 'Third Year',
  4: 'Fourth Year',
};

const FILENAME_PATTERN =
  /^(First Year|Second Year|Third Year|Fourth Year)\s+([1-9][A-Za-z])\.(xlsx|xls)$/i;

/**
 * Parses student-list Excel filenames such as "First Year 1A.xlsx" or "Second Year 2A.xlsx".
 */
export function parseStudentListFilename(
  filename: string
): { ok: true; data: ParsedStudentListFilename } | { ok: false; error: string } {
  const base = filename.replace(/^.*[\\/]/, '').trim();
  const match = base.match(FILENAME_PATTERN);

  if (!match) {
    return {
      ok: false,
      error:
        'Filename does not match the required format. Rename the file like "First Year 1A.xlsx" or "Second Year 2A.xlsx".',
    };
  }

  const yearLabelKey = match[1].toLowerCase().replace(/\s+/g, ' ');
  const year = YEAR_LABEL_TO_NUMBER[yearLabelKey];
  const sectionCode = match[2].toUpperCase();
  const sectionYear = parseInt(sectionCode.charAt(0), 10);
  const yearLabel = NUMBER_TO_YEAR_LABEL[year] ?? match[1];

  if (sectionYear !== year) {
    return {
      ok: false,
      error: `Section code "${sectionCode}" does not match ${yearLabel}. Use a section code that starts with ${year} (e.g. ${year}A, ${year}B).`,
    };
  }

  return { ok: true, data: { sectionCode, year, yearLabel } };
}

export function isExcelFilename(filename: string): boolean {
  const lower = filename.toLowerCase();
  return lower.endsWith('.xlsx') || lower.endsWith('.xls');
}
