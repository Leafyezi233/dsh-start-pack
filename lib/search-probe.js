import { valueOf } from './compaction-gate.js';
import { enabled } from './feature-gate.js';

const providers = new Map([
	['@deepseek-ai/dsh-web-search-deepseek', 'deepseek-official'],
	['@deepseek-ai/dsh-web-search-exa', 'exa'],
	['@deepseek-ai/dsh-web-search-perplexity', 'perplexity'],
	['dsh-web-search-aggregation', 'aggregated'],
	['dsh-web-search-searxng', 'searxng'],
]);
const companions = new Set(['dsh-web-search-aggregation', 'dsh-web-search-searxng']);
const safeId = (value) => typeof value === 'string' && /^[a-zA-Z0-9][\w.-]{0,63}$/.test(value) ? value : null;
const disabled = (entry) => entry?.disabled || entry?.options?.disabled;
const configOf = (entry) => entry?.options?.config ?? entry?.config;
const matchesProvider = (name) => typeof name === 'string' && name.length <= 120 &&
	/^(?:@[\w.-]+\/)?(?:dsh-)?web-search(?:-[\w.-]+)?$/i.test(name);

function endpointConfigured(entry, env) {
	try {
		const configured = valueOf(configOf(entry)?.baseURL, '');
		const endpoint = new URL(configured || env.SEARXNG_URL);
		return endpoint.protocol === 'https:' || endpoint.protocol === 'http:';
	} catch {
		return false;
	}
}

// Loader evidence is neither a registration check nor a connectivity check.
// Never return provider options, endpoint URLs or environment values to the client.
export function probeSearch(ctx, features = {}, env = process.env) {
	const status = {
		state: 'unknown',
		configuredProvider: null,
		selectedProvider: null,
		installedProviders: [],
		enabledProviders: [],
		registeredProviders: null,
		hasOpenSourceFree: false,
	};
	try {
		if (!enabled(features, 'webTools')) return { ...status, state: 'disabled' };
		const loader = ctx?.get?.('loader');
		if (typeof loader?.entries !== 'function') return status;

		const entries = [...loader.entries()];
		const byName = (entry) => entry?.options?.name ?? entry?.name ?? entry?.id;
		const web = entries.find((row) => row?.id === 'web' || byName(row) === '@deepseek-ai/dsh-web');
		if (disabled(web)) return { ...status, state: 'disabled' };
		const selection = valueOf(configOf(web)?.searchProvider, env.DSH_WEB_SEARCH_PROVIDER ?? null);
		const rawSelection = selection;
		status.configuredProvider = safeId(rawSelection);
		const registered = ctx?.get?.('web')?.listProviders?.()?.search;
		if (Array.isArray(registered)) {
			status.registeredProviders = [...new Set(registered.map(({ id }) => safeId(id)).filter(Boolean))].sort().slice(0, 24);
		}
		const rows = entries.filter((row) => matchesProvider(byName(row)));
		const names = (items) => [...new Set(items.map(byName))].sort().slice(0, 24);
		const active = rows.filter((row) => !disabled(row));
		status.installedProviders = names(rows);
		status.enabledProviders = names(active);
		status.hasOpenSourceFree = active.some((row) => companions.has(byName(row)));
		const idOf = (row) => providers.get(byName(row)) ?? safeId(valueOf(configOf(row)?.id, null));

		let candidate;
		if (rawSelection !== null) {
			const matching = active.filter((row) => status.configuredProvider && idOf(row) === status.configuredProvider);
			if (matching.length > 1) return { ...status, state: 'ambiguous-risk' };
			if (matching.length === 0) {
				if (status.configuredProvider && status.registeredProviders?.includes(status.configuredProvider)) {
					status.selectedProvider = status.configuredProvider;
					return {
						...status,
						state: status.selectedProvider === 'deepseek-official' ? 'stock-selected' : 'configured-unverified',
					};
				}
				return { ...status, state: 'configuration-mismatch' };
			}
			[candidate] = matching;
		} else {
			if (active.length > 1) return { ...status, state: 'ambiguous-risk' };
			[candidate] = active;
		}
		if (!candidate) return { ...status, state: 'no-provider' };

		const name = byName(candidate);
		status.selectedProvider =
			idOf(candidate) ?? (status.registeredProviders?.length === 1 ? status.registeredProviders[0] : null);
		if (!status.selectedProvider) return status;
		if (Array.isArray(registered) && !registered.some(({ id }) => id === status.selectedProvider)) {
			return { ...status, state: 'provider-not-registered' };
		}
		if (name === 'dsh-web-search-searxng' && !endpointConfigured(candidate, env)) {
			return { ...status, state: 'endpoint-required' };
		}
		return { ...status, state: name === '@deepseek-ai/dsh-web-search-deepseek' ? 'stock-selected' : 'configured-unverified' };
	} catch {
		return status;
	}
}
