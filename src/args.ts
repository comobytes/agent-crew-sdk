/** Splits CLI arguments into plain ones and the value of each flag that takes one (`--out <dir>`). Other `--flags` are ignored. */
export function parseArgs(args: string[], valueFlags: string[]): { positional: string[]; flags: Record<string, string | undefined> } {
  const positional: string[] = [];
  const flags: Record<string, string | undefined> = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (valueFlags.includes(a)) flags[a] = args[++i];
    else if (!a.startsWith('--')) positional.push(a);
  }
  return { positional, flags };
}
