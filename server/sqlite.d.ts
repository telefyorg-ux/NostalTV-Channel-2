declare module 'node:sqlite' {
  export interface StatementSync {
    all(...params: Array<string | number | bigint | null | Uint8Array>): Record<string, unknown>[];
    get(...params: Array<string | number | bigint | null | Uint8Array>): Record<string, unknown> | undefined;
    run(...params: Array<string | number | bigint | null | Uint8Array>): {
      changes: number | bigint;
      lastInsertRowid: number | bigint;
    };
  }

  export class DatabaseSync {
    constructor(location: string, options?: { open?: boolean; readOnly?: boolean });
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}
