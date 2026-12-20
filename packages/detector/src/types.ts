export type Level = "P0" | "P1" | "P2";

export interface Finding {
  rule: string;
  level: Level;
  file: string;
  line: number;
  message: string;
  excerpt: string;
}

export interface SourceFile {
  path: string;
  text: string;
}

/** A static rule reads one file and reports findings in it. */
export interface StaticRule {
  id: string;
  level: Level;
  /** File extensions the rule reads, without the dot. */
  extensions: readonly string[];
  check(file: SourceFile): Omit<Finding, "rule" | "level" | "file">[];
}
