// Canonical DSH Web host DOM selector registry & surface probe.
// Centralizes host DOM coupling so upstream DSH layout changes can be updated in one place.
const HOST_DOM = Object.freeze({
	conversationContent: '[data-conversation-content][data-conversation-session]',
	conversationScroll: '[data-conversation-scroll]',
	composerSeat: '[data-composer-seat]',
	composerBar: ':scope > [data-slot="conversation.composer.bar"]',
	composerCard: '[data-composer-card]',
	composerHero: '[class*="_composerHero"]',
	composerPlainInput: '[contenteditable="true"][data-phase="plain"]:not([aria-disabled="true"])',
	composerPlaceholder: '[data-composer-placeholder]',
	composerBlockingOverlay: '[aria-expanded="true"][aria-haspopup], [role="listbox"], [role="dialog"], [data-composer-composing]',
	composerStats: '[data-composer-stats]',
	composerStat: '[data-composer-stat]',
	rightbarCol: '[data-rightbar-col]',
	rightbarOpen: '[data-rightbar-fullscreen], [data-rightbar-open="true"], [data-slot="rightbar"]',
	chatFlowSlot: ':scope > [data-slot="conversation.chat.flow"]',
	conversationTabs: '[data-conversation-tabs] button[role="tab"]',
	chatFlowMessages: '[data-chat-flow-kind="user"], [data-chat-flow-kind="assistant-step"]',
	turnProcessButtons: '[data-chat-flow-kind="turn-process"] button[data-turn-process]',
	chatRunning: '[data-chat-running]',
	turnDurationNumber: '[class$="_durationNumber"]',
	sendButtonIcon: 'svg[viewBox="0 0 16 16"] path',
	sendButtonBusyIcon: 'svg rect, svg circle',
	sessionContainer: id => `[data-conversation-session="${id}"]`,
	sessionChatFlow: id => `[data-conversation-session="${id}"] [data-chat-flow]`,
	sessionContent: id => `[data-conversation-content][data-conversation-session="${id}"]`,
});

function probeHostSurface(doc, sessionId) {
	if (!doc || typeof doc.querySelector !== 'function') {
		return { available: false, conversationContent: false, composerCard: false, composerSeat: false, rightbarCol: false, chatFlow: false };
	}
	const contentSel = sessionId ? HOST_DOM.sessionContent(sessionId) : HOST_DOM.conversationContent;
	const flowSel = sessionId ? HOST_DOM.sessionChatFlow(sessionId) : '[data-chat-flow]';
	const conversationContent = Boolean(doc.querySelector(contentSel));
	const composerCard = Boolean(doc.querySelector(HOST_DOM.composerCard));
	const composerSeat = Boolean(doc.querySelector(HOST_DOM.composerSeat));
	const rightbarCol = Boolean(doc.querySelector(HOST_DOM.rightbarCol));
	const chatFlow = Boolean(doc.querySelector(flowSel));
	return { available: conversationContent || composerCard, conversationContent, composerCard, composerSeat, rightbarCol, chatFlow };
}

