declare module 'xlsx' {
  export function read(data: ArrayBuffer | string, opts?: { type?: string }): WorkBook;
  export const utils: {
    sheet_to_json<T = unknown>(sheet: WorkSheet, opts?: { defval?: unknown }): T[];
  };
  export interface WorkBook {
    SheetNames: string[];
    Sheets: Record<string, WorkSheet>;
  }
  export interface WorkSheet {
    [cell: string]: unknown;
  }
}
