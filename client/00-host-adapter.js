// Canonical DSH Web host DOM selector registry.
// Centralizes host DOM coupling so upstream DSH layout changes can be updated in one place.
function escapeAttrValue(value) {
	const text = String(value ?? '');
	if (typeof globalThis.CSS?.escape === 'function') return globalThis.CSS.escape(text);
	return text.replace(/["\\\r\n\f\0]/g, char => `\\${char.charCodeAt(0).toString(16)} `);
}

const HOST_DOM = Object.freeze({
	composerSeat: '[data-composer-seat]',
	composerCard: '[data-composer-card]',
	composerHero: '[class*="_composerHero"]',
	composerStats: '[data-composer-stats]',
	composerStat: '[data-composer-stat]',
	chatFlowSlot: ':scope > [data-slot="conversation.chat.flow"]',
	conversationTabs: '[data-conversation-tabs] button[role="tab"]',
	chatFlowMessages: '[data-chat-flow-kind="user"], [data-chat-flow-kind="assistant-step"]',
	turnProcessButtons: '[data-chat-flow-kind="turn-process"] button[data-turn-process]',
	chatRunning: '[data-chat-running]',
	turnDurationNumber: '[class$="_durationNumber"]',
	sessionContainer: id => `[data-conversation-session="${escapeAttrValue(id)}"]`,
	sessionChatFlow: id => `[data-conversation-session="${escapeAttrValue(id)}"] [data-chat-flow]`,
	sessionContent: id => `[data-conversation-content][data-conversation-session="${escapeAttrValue(id)}"]`,
});

