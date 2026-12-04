// These native runtime context slots only advertise a source directory or GUI
// address. They do not carry policy, permissions, commands, or tool schemas.
const OPTIONAL_HOST_HINTS = new Set(['harness:source', 'app:web-surface']);

export function normalizeBuildPromptContexts(assembly, onMissingHint = () => {}) {
	if (!Array.isArray(assembly?.contexts)) return assembly;
	let changed = false;
	const contexts = assembly.contexts.map((context) => {
		if (context?.interpolate !== false || typeof context.text === 'string') return context;
		// A missing informational hint is equivalent to native empty text.
		// Never drop/replace required or unidentified context. The native
		// assembly output does not consistently expose registration metadata.
		if (context.text === undefined && context.required !== true && OPTIONAL_HOST_HINTS.has(context.name)) {
			changed = true;
			onMissingHint(context.name);
			return { ...context, text: '' };
		}
		const name = typeof context.name === 'string' && /^[\w:.-]{1,96}$/u.test(context.name)
			? context.name
			: '(unidentified)';
		throw new TypeError(`PowerPack pp-build: literal runtime context ${name} must provide text; turn stopped before sending the next request`);
	});
	return changed ? { ...assembly, contexts } : assembly;
}
