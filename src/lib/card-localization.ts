import type { LocaleCode, ResourceArtifactDescriptor, TextArtifactDescriptor } from "./content-types";

export type CardText = (key: string, source: string) => string;

export function createCardLocalizations(fetchText: (asset: TextArtifactDescriptor) => Promise<Record<string, string>>) {
  const scopes = new Set<ResourceArtifactDescriptor>();
  const requests = new Map<string, Promise<void>>();
  const tables = new Map<LocaleCode, Map<string, string>>();
  const listeners = new Set<() => void>();
  const unavailable = new Map<string, LocaleCode>();
  let revision = 0;
  function changed() {
    revision++;
    for (const listener of listeners) listener();
  }

  function load(locale: LocaleCode, asset: TextArtifactDescriptor) {
    const cached = requests.get(asset.path);
    if (cached) return cached;
    const request = fetchText(asset).then(entries => {
      let table = tables.get(locale);
      if (!table) tables.set(locale, table = new Map());
      for (const [key, value] of Object.entries(entries)) table.set(key, value);
      unavailable.delete(asset.path);
      changed();
    }).catch(error => {
      requests.delete(asset.path);
      if (!unavailable.has(asset.path)) {
        unavailable.set(asset.path, locale);
        changed();
      }
      throw error;
    });
    requests.set(asset.path, request);
    return request;
  }

  return {
    async loadScope(scope: ResourceArtifactDescriptor, locale: LocaleCode, required = false) {
      scopes.add(scope);
      const asset = locale === "zh" ? undefined : scope.localized?.[locale];
      if (asset) {
        const request = load(locale, asset);
        if (required) await request;
        else await request.catch(() => undefined);
      }
    },
    async refresh(locale: LocaleCode) {
      if (locale === "zh") return;
      await Promise.all(Array.from(scopes, scope => {
        const asset = scope.localized?.[locale];
        return asset ? load(locale, asset) : undefined;
      }));
    },
    unavailable: (locale: LocaleCode) => Array.from(unavailable.values()).includes(locale),
    text(locale: LocaleCode, key: string, source: string) {
      return tables.get(locale)?.get(key) ?? source;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    snapshot: () => revision,
  };
}
