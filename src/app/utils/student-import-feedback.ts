export const STUDENT_IMPORT_FILENAME_REQUIREMENTS = [
  'File type: Excel (.xlsx or .xls)',
  'Filename format: First Year 1A.xlsx',
  'Year label: First Year, Second Year, Third Year, or Fourth Year',
  'Section code after the year label (e.g. 1A, 2B) must match that year',
];

export const STUDENT_IMPORT_COLUMN_REQUIREMENTS = [
  'Use the first sheet only — one row per student',
  'Required column header: Name',
  'Required column header: Student ID',
];

export interface ImportFailure {
  fileName: string;
  issues: string[];
  requirements: string[];
}

export interface ImportSuccess {
  fileName: string;
  sectionCode: string;
  studentCount: number;
}

export interface StudentImportResult {
  totalStudents: number;
  sectionsUpdated: string[];
  successes: ImportSuccess[];
  failures: ImportFailure[];
  importedFiles: number;
}

export function excelTypeImportFailure(fileName: string): ImportFailure {
  return {
    fileName,
    issues: ['File not imported. Only Excel files (.xlsx or .xls) can be imported.'],
    requirements: ['File type: Excel (.xlsx or .xls)', ...STUDENT_IMPORT_COLUMN_REQUIREMENTS],
  };
}

export function filenameImportFailure(fileName: string, issue: string): ImportFailure {
  return {
    fileName,
    issues: [`File not imported. ${issue}`],
    requirements: STUDENT_IMPORT_FILENAME_REQUIREMENTS,
  };
}

export function columnImportFailure(
  fileName: string,
  issues: string[],
  foundColumns?: string[]
): ImportFailure {
  const requirements = [...STUDENT_IMPORT_COLUMN_REQUIREMENTS];
  if (foundColumns && foundColumns.length > 0) {
    requirements.push(`Columns found in file: ${foundColumns.join(', ')}`);
  } else {
    requirements.push('Columns found in file: (none detected)');
  }

  return {
    fileName,
    issues: issues.map((issue) => (issue.startsWith('File not imported') ? issue : `File not imported. ${issue}`)),
    requirements,
  };
}

export function emptyImportResult(): StudentImportResult {
  return {
    totalStudents: 0,
    sectionsUpdated: [],
    successes: [],
    failures: [],
    importedFiles: 0,
  };
}
