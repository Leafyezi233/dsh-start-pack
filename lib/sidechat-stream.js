// Live frames are presentation only; authoritative durable messages replace them.
// Hosts without live frames still deliver settled message increments.
export function createAssistantView(agent, { emit, replace }) {
	let committed = '',
		live = null,
		lastRevision = -1;
	const seen = new Set();
	const render = () => replace?.((committed + (live?.text ?? '')).slice(0, 60000));
	const settle = (event) => {
		if (!['assistant/message', 'assistant/attempt'].includes(event?.type) || seen.has(event.seq)) return;
		seen.add(event.seq);
		const data = event.data ?? {};
		if (live && live.turn === data.turn && live.step === data.step) live = null;
		if (event.type === 'assistant/message') {
			const text = (Array.isArray(data.message?.content) ? data.message.content : [])
				.filter((b) => b?.type === 'text' && typeof b.text === 'string')
				.map((b) => b.text)
				.join('');
			if (text) {
				committed = (committed + text + '\n').slice(0, 60000);
				if (typeof replace !== 'function') emit(text + '\n');
			}
		}
		render();
	};
	const frame = (payload) => {
		if (typeof replace !== 'function' || payload?.agent !== agent) return;
		const f = payload.frame;
		if (!f || !Number.isSafeInteger(f.revision) || f.revision <= lastRevision) return;
		lastRevision = f.revision;
		if (f.type === 'start' && typeof f.attemptId === 'string') {
			live = { id: f.attemptId, turn: f.turn, step: f.step, next: 0, text: '', gap: false };
			render();
			return;
		}
		if (!live || f.attemptId !== live.id) return;
		if (f.type === 'chunk') {
			if (f.index !== live.next) {
				live.gap = true;
				live.text = '';
				render();
				return;
			}
			live.next++;
			if (!live.gap && f.chunk?.type === 'text-delta' && typeof f.chunk.text === 'string') {
				live.text = (live.text + f.chunk.text).slice(0, 60000);
				render();
			}
		} else if (f.type === 'end') {
			// A committed frame may precede an adapter's replay; retain only until the durable result is seen.
			if (f.outcome?.kind === 'abandoned' || seen.has(f.outcome?.seq)) {
				live = null;
				render();
			}
		}
	};
	return {
		frame,
		settle,
		finish() {
			live = null;
			render();
		},
	};
}
