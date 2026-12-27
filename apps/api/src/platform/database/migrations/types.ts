import type { DatabaseSync } from "node:sqlite";

export interface Migration {
  id: string;
  apply(database: DatabaseSync): void;
}
