/** `<sdk>/manifest`: what `plugin.json` may hold, and the validation the app runs on it. No dependencies. */
import type { PluginAuthKind, PluginAuthMethod, PluginValue } from './types.js';

export type { PluginAuthKind, PluginAuthMethod, PluginValue };

export type PluginFieldType = 'string' | 'secret' | 'boolean' | 'number';

/** One setting the plugin declares in its manifest; the host renders the form and stores the values. */
export type PluginSettingField = {
  key: string; label: string; type: PluginFieldType; description?: string; default?: PluginValue;
  /** `string` only: a searchable list to pick several values from (`settingOptions`). Stored as comma-separated text. */
  multiselect?: boolean;
};

/** `plugin.json`, validated. Paths are relative to the plugin folder. */
export type PluginManifest = {
  id: string;
  name: string;
  version: string;
  description?: string;
  /** Built ESM that default-exports `definePlugin({...})`. Name it `.mjs`: a `.js` file without a package.json `"type": "module"` may be read as CommonJS (and cached by path). */
  server?: string;
  /** Built ESM that default-exports `defineWebPlugin({...})`; needed for a tab. */
  web?: string;
  tab?: { title: string; icon?: string };
  /** Tile color in the Plugins page: `#rgb` or `#rrggbb`. Without it the UI derives one from the id. */
  color?: string;
  /** The plugin never changes anything in the outside tool. Shown as a read-only chip. */
  readOnly?: boolean;
  /** One line on what the user must install or do first (e.g. a CLI). */
  setup?: string;
  settings: PluginSettingField[];
  /** The ways it can sign in, preferred first. Empty: not declared. */
  auth: PluginAuthMethod[];
};

export const PLUGIN_ID = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const FIELD_KEY = /^[a-zA-Z][a-zA-Z0-9_]{0,39}$/;
const FIELD_TYPES: PluginFieldType[] = ['string', 'secret', 'boolean', 'number'];

const JS_TYPE: Record<PluginFieldType, string> = { string: 'string', secret: 'string', boolean: 'boolean', number: 'number' };

const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** A path inside the plugin folder: relative, no `..`, a .js/.mjs file. */
function toBundlePath(v: unknown, what: string): string | undefined {
  if (v === undefined) return undefined;
  const p = str(v);
  if (!p || p.startsWith('/') || p.includes('\\') || p.split('/').includes('..') || !/\.m?js$/.test(p)) throw new Error(`plugin.json: "${what}" must be a relative path to a .js file inside the plugin folder`);
  return p;
}

function toField(raw: unknown): PluginSettingField {
  const f = (raw ?? {}) as Record<string, unknown>;
  const key = str(f.key);
  if (!FIELD_KEY.test(key)) throw new Error(`plugin.json: bad setting key "${key}" (letters, digits, _; must start with a letter)`);
  const type = (f.type ?? 'string') as PluginFieldType;
  if (!FIELD_TYPES.includes(type)) throw new Error(`plugin.json: setting "${key}" has unknown type "${String(f.type)}"`);
  const def = f.default;
  if (def !== undefined && type !== 'secret' && typeof def !== JS_TYPE[type]) throw new Error(`plugin.json: default of "${key}" is not a ${type}`);
  if (f.multiselect === true && type !== 'string') throw new Error(`plugin.json: setting "${key}": "multiselect" works only on a string setting`);
  return { key, label: str(f.label) || key, type, ...(f.multiselect === true ? { multiselect: true } : {}), ...(str(f.description) ? { description: str(f.description) } : {}), ...(def !== undefined && type !== 'secret' ? { default: def as PluginValue } : {}) };
}

const AUTH_KINDS: PluginAuthKind[] = ['mcp', 'key', 'cli'];
const BIN = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,60}$/;

/** `auth` of `plugin.json` → the declared methods, or throws why one is unusable. Each kind may appear once. */
export function fromManifestAuthToInternalMethods(raw: unknown, settings: PluginSettingField[]): PluginAuthMethod[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw new Error('plugin.json: "auth" must be a list of methods');
  const out = raw.map((entry): PluginAuthMethod => {
    const a = (entry ?? {}) as Record<string, unknown>;
    const kind = a.kind as PluginAuthKind;
    if (!AUTH_KINDS.includes(kind)) throw new Error(`plugin.json: auth kind "${String(a.kind)}" must be one of ${AUTH_KINDS.join(', ')}`);
    const opt = (k: string) => (str(a[k]) ? { [k]: str(a[k]) } : {});
    const base: PluginAuthMethod = { kind, ...opt('label'), ...opt('docsUrl') };
    if (kind === 'cli') {
      const bin = str(a.bin);
      if (!BIN.test(bin)) throw new Error('plugin.json: a "cli" auth needs a "bin" (the program name, no path)');
      const check = str(a.check);
      if (check && check.split(/\s+/)[0] !== bin) throw new Error(`plugin.json: the "check" command of ${bin} must start with "${bin}"`);
      return { ...base, bin, ...opt('install'), ...opt('login'), ...(check ? { check } : {}) };
    }
    if (kind === 'key') {
      const setting = str(a.setting);
      if (settings.find((f) => f.key === setting)?.type !== 'secret') throw new Error('plugin.json: a "key" auth needs "setting": the key of a setting of type "secret"');
      const scopes = Array.isArray(a.scopes) ? a.scopes.map(str).filter(Boolean) : [];
      return { ...base, setting, ...(scopes.length ? { scopes } : {}), ...opt('where') };
    }
    const server = str(a.server);
    if (!server) throw new Error('plugin.json: an "mcp" auth needs a "server" (its name in Claude\'s MCP list, or its URL)');
    const setting = str(a.setting);
    if (setting && settings.find((f) => f.key === setting)?.type !== 'secret') throw new Error('plugin.json: the "setting" of an "mcp" auth must be a setting of type "secret"');
    return { ...base, server, ...(setting ? { setting } : {}), ...opt('signIn') };
  });
  if (new Set(out.map((a) => a.kind)).size !== out.length) throw new Error('plugin.json: each auth kind may be declared once');
  return out;
}

/** `plugin.json` (parsed) → a manifest, or throws why it is unusable. The folder name must equal the id. */
export function fromManifestFileToInternalManifest(raw: unknown, folder: string): PluginManifest {
  const m = (raw ?? {}) as Record<string, unknown>;
  const id = str(m.id);
  if (!PLUGIN_ID.test(id)) throw new Error('plugin.json: "id" must be lowercase letters, digits, - or _ (max 40)');
  if (id !== folder) throw new Error(`plugin.json: id "${id}" must match the folder name "${folder}"`);
  const name = str(m.name);
  if (!name) throw new Error('plugin.json: the plugin needs a "name"');
  const server = toBundlePath(m.server, 'server');
  const web = toBundlePath(m.web, 'web');
  if (!server && !web) throw new Error('plugin.json: set "server" and/or "web"');
  const tabRaw = m.tab as Record<string, unknown> | undefined;
  if (tabRaw && !web) throw new Error('plugin.json: a "tab" needs a "web" bundle');
  const tab = tabRaw ? { title: str(tabRaw.title) || name, ...(str(tabRaw.icon) ? { icon: str(tabRaw.icon) } : {}) } : undefined;
  const settings = Array.isArray(m.settings) ? m.settings.map(toField) : [];
  if (new Set(settings.map((s) => s.key)).size !== settings.length) throw new Error('plugin.json: setting keys must be unique');
  // An unusable color is dropped rather than failing the plugin: it only tints a tile (and it is never interpolated into CSS unchecked).
  const auth = fromManifestAuthToInternalMethods(m.auth, settings);
  const color = str(m.color);
  const setup = str(m.setup);
  return {
    id, name, version: str(m.version) || '0.0.0', ...(str(m.description) ? { description: str(m.description) } : {}), ...(server ? { server } : {}), ...(web ? { web } : {}), ...(tab ? { tab } : {}),
    ...(HEX_COLOR.test(color) ? { color } : {}), ...(m.readOnly === true ? { readOnly: true } : {}), ...(setup ? { setup } : {}), settings, auth,
  };
}
