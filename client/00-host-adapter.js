// Canonical DSH Web host DOM selector registry & surface probe.
// Centralizes host DOM coupling so upstream DSH layout changes can be updated in one place.
function escapeAttrValue(value) {
	const text = String(value ?? '');
	if (typeof globalThis.CSS?.escape === 'function') return globalThis.CSS.escape(text);
	return text.replace(/["\\\r\n\0]/g, '\\$&');
}

const HOST_DOM = Object.freeze({
	conversationContent: '[data-conversation-content][data-conversation-session]',
	composerSeat: '[data-composer-seat]',
	composerCard: '[data-composer-card]',
	composerHero: '[class*="_composerHero"]',
	composerStats: '[data-composer-stats]',
	composerStat: '[data-composer-stat]',
	rightbarCol: '[data-rightbar-col]',
	chatFlow: '[data-chat-flow]',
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

function probeHostSurface(doc, sessionId) {
	const empty = { available: false, conversationContent: false, composerCard: false, composerSeat: false, rightbarCol: false, chatFlow: false };
	if (!doc || typeof doc.querySelector !== 'function') return empty;
	try {
		const contentSel = sessionId ? HOST_DOM.sessionContent(sessionId) : HOST_DOM.conversationContent;
		const flowSel = sessionId ? HOST_DOM.sessionChatFlow(sessionId) : HOST_DOM.chatFlow;
		const conversationContent = Boolean(doc.querySelector(contentSel));
		const composerCard = Boolean(doc.querySelector(HOST_DOM.composerCard));
		const composerSeat = Boolean(doc.querySelector(HOST_DOM.composerSeat));
		const rightbarCol = Boolean(doc.querySelector(HOST_DOM.rightbarCol));
		const chatFlow = Boolean(doc.querySelector(flowSel));
		return { available: conversationContent || composerCard, conversationContent, composerCard, composerSeat, rightbarCol, chatFlow };
	} catch {
		return empty;
	}
}

