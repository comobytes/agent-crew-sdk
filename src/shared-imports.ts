import { SHARED_MODULES } from './shared-modules.js';

const IMPORT = /^import\s+([^;]*?)\s+from\s+["']([^"']+)["'];?[ \t]*$/gm;
const ident = (name: string) => `__shared_${name.replace(/[^a-zA-Z0-9]/g, '_')}`;

/** `a as b` → `a: b` for a destructuring pattern. */
const toPattern = (names: string) => names.split(',').map((n) => n.trim()).filter(Boolean).map((n) => n.replace(/^(\S+)\s+as\s+(\S+)$/, '$1: $2')).join(', ');

/**
 * Turns `import { Button } from "antd"` in esbuild's output into a read from the host's registry
 * (`globalThis.__AGENT_CREW__.shared`), so the plugin uses the page's own copy of each library.
 */
export function rewriteSharedImports(code: string, shared: readonly string[] = SHARED_MODULES): string {
  // Every import gets its own name: a bundle may import the same library from several places.
  let n = 0;
  return code.replace(IMPORT, (whole, clause: string, mod: string) => {
    if (!shared.includes(mod)) return whole;
    const m = `${ident(mod)}_${n++}`;
    const lines = [`const ${m} = globalThis.__AGENT_CREW__.shared[${JSON.stringify(mod)}];`];
    // `import React, { useState } from "react"` / `import * as R from "react"` / `import { a as b } from "react"`
    const ns = /^(?:([\w$]+)\s*,\s*)?\*\s+as\s+([\w$]+)$/.exec(clause.trim());
    const named = /^(?:([\w$]+)\s*,\s*)?\{([\s\S]*)\}$/.exec(clause.trim());
    const only = /^([\w$]+)$/.exec(clause.trim());
    if (ns) {
      if (ns[1]) lines.push(`const ${ns[1]} = ${m}.default ?? ${m};`);
      lines.push(`const ${ns[2]} = ${m};`);
    } else if (named) {
      if (named[1]) lines.push(`const ${named[1]} = ${m}.default ?? ${m};`);
      const pattern = toPattern(named[2]);
      if (pattern) lines.push(`const { ${pattern} } = ${m};`);
    } else if (only) {
      lines.push(`const ${only[1]} = ${m}.default ?? ${m};`);
    } else {
      throw new Error(`Cannot rewrite the import of "${mod}": ${whole}`);
    }
    return lines.join('\n');
  });
}
