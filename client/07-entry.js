function apply(ctx) {
	const t = ctx.locale.bind(LOCALE);
	const status = statusStore(ctx);
	const sidechat = createSideChatStore(ctx);
	const attachmentToast = createHandoffAttachmentToast(ctx, t);
	const modes = createModeActions(ctx, attachmentToast.show);
	const dot = createDotNavigation(ctx);
	const recovery = createDotRecoveryStore();
	const fillComposer = (text, options) => fillMainComposer(ctx, text, options);
	const drawerProps = { sidechat, status, locale: ctx.locale, t, fillComposer, dot,
		activeSession: () => activeMainId(ctx),
		activeSubscribe: listener => ctx.get('sessions')?.list?.subscribe?.(listener) ?? (() => {}),
		sessionRow: id => { const row = ctx.get('sessions')?.list?.getSnapshot()?.byId?.[id]; return { id, title: row?.displayTitle || row?.title || row?.projectionValues?.title }; },
	};
	const messages = (index) =>
		Object.fromEntries(Object.entries(translations).map(([key, texts]) => [key, texts[index]]));
	ctx.effect(installStyles, 'powerpack: UI styles');
	ctx.effect(() => ctx.locale.register(LOCALE, { en: messages(0), zh: messages(1) }), 'powerpack: locales');
	ctx.effect(attachmentToast.mount, 'powerpack: handoff attachment toast');
	function register(name, options, component) {
		try {
			return ctx.slots.inject(name, () => ctx.slots.register({ name, locale: LOCALE, ...options }, component));
		} catch {
			// A host can omit an optional surface.
		}
	}
	ctx.effect(
		() =>
			ctx.configForms.whileServed([NAMESPACE], () => {
				const sharedForm = ctx.configForms.get?.(NAMESPACE);
				const entries = [
					['settings.section', { id: NAMESPACE, order: 900, label: 'DSH Powerpack' }, 'settings'],
					['plugins.bundle.config', { key: PACKAGE_NAME }, 'bundle'],
					['plugins.row.config', { key: PACKAGE_NAME + '#' + NAMESPACE }, 'row'],
					['plugins.item', { id: NAMESPACE, order: 900, label: () => t('title') }, 'item'],
				];
				const disposers = entries.map(([name, options, surface]) =>
					register(
						name,
						{
							...options,
							inject: () => ({ status, drawerProps, sharedForm, surface }),
						},
						Powerpack,
					),
				);
				return () => disposers.reverse().forEach((dispose) => dispose?.());
			}),
		'powerpack: settings and plugins surfaces',
	);
	ctx.effect(
		() =>
			register(
				'conversation.session.header.actions',
				{
					id: NAMESPACE + '-sidechat',
					order: 900,
					inject: (scopedSessionId) => ({ drawerProps, scopedSessionId }),
				},
				SideChatDrawer,
			),
		'powerpack: conversation launcher',
	);
	ctx.effect(
		() =>
			register(
				'conversation.input.dock',
				{
					id: 'powerpack-modes',
					order: -200,
					inject: () => ({ modes, dot, status, fillComposer }),
				},
				ModeDock,
			),
		'powerpack: new session modes',
	);
	ctx.effect(
		() =>
			register(
				'main',
				{
					key: dotPanelId,
					inject: () => ({ dot }),
				},
				DotPanel,
			),
		'powerpack: Dot destination',
	);
	ctx.effect(
		() =>
			register(
				'sidebar.panellist',
				{
					id: dotPanelId,
					order: -100,
					label: () => t('dotTitle'),
				},
				() => jsx('span', { 'aria-hidden': true, className: 'pp-sidebar-assistant-mark',
					style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 16, height: 16 },
					children: assistantWhale(16) }),
			),
		'powerpack: Dot entry',
	);
	ctx.effect(
		() =>
			register(
				'conversation.session.header.utilities',
				{
					id: 'powerpack-session-hud',
					order: 895,
					inject: (scopedSessionId) => ({ scopedSessionId, status, fillComposer, modes }),
				},
				SessionHud,
			),
		'powerpack: session HUD',
	);
	ctx.effect(
		() => register('conversation.session.header.utilities', {
			id: 'powerpack-assistant-identity', order: 898,
			inject: (scopedSessionId) => ({ ctx, dot, scopedSessionId }),
		}, AssistantIdentity),
		'powerpack: assistant identity',
	);
	ctx.effect(
		() =>
			register(
				'conversation.session.header.utilities',
				{
					id: 'powerpack-dot-memory',
					order: 899,
					inject: (scopedSessionId) => ({ dot, scopedSessionId }),
				},
				DotMemory,
			),
		'powerpack: Dot memory',
	);
	ctx.effect(() => {
		if (typeof document === 'undefined') return;
		const controller = new AbortController();
		void dot.binding(controller.signal).catch(() => {});
		return () => {
			controller.abort();
			dot.dispose();
		};
	}, 'powerpack: Dot binding');
	ctx.effect(() => {
		if (typeof document === 'undefined') return;
		function onShortcut(event) {
			if (
				event.defaultPrevented ||
				event.isComposing || event.keyCode === 229 ||
				event.repeat ||
				!event.altKey ||
				event.ctrlKey ||
				event.metaKey ||
				(event.key !== '/' && event.code !== 'Slash') ||
				!sidechat.getSnapshot().target || activeMainId(ctx) !== sidechat.getSnapshot().target ||
				status.getSnapshot().value?.capabilities?.sideChat !== true ||
				!status.getSnapshot().value?.sessions?.some(row => row.id === sidechat.getSnapshot().target)
			)
				return;
			event.preventDefault();
			void (sidechat.getSnapshot().open ? sidechat.close() : sidechat.open());
		}
		document.addEventListener('keydown', onShortcut);
		return () => document.removeEventListener('keydown', onShortcut);
	}, 'powerpack: SideChat shortcut');
	ctx.effect(() => {
		let previous = dot.getSnapshot();
		const release = dot.subscribe(() => { if (previous !== dot.getSnapshot()) { previous = dot.getSnapshot(); recovery.clear(); } });
		return () => { release(); recovery.clear(); };
	}, 'powerpack: Dot withdrawal lifetime');
	ctx.effect(() => register('conversation.input.activity', { id: 'powerpack-dot-send', order: 900,
		inject: (scopedSessionId) => ({ ctx, dot, status, recovery, scopedSessionId }) }, DotNativeSend), 'powerpack: native Dot send');
	ctx.effect(() => register('conversation.input.dock', { id: 'powerpack-dot-turn', order: -195,
		inject: (scopedSessionId) => ({ ctx, dot, status, recovery, scopedSessionId }) }, DotTurnDock), 'powerpack: Dot turn dock');
	ctx.effect(() => register('conversation.input.dock', { id: 'powerpack-dot-workers', order: -190,
		inject: () => ({ dot, status }) }, DotWorkerDock), 'powerpack: Dot worker dock');
	ctx.effect(() => () => sidechat.dispose(), 'powerpack: sidechat cleanup');
}

return {
	[Symbol.toStringTag]: 'Module',
	apply,
	name: NAMESPACE,
	inject: [
		'slots',
		'locale',
		'configForms',
		'remote',
		'remote.agentPresets',
		'sessions',
		'uiWorkspace',
		'conversation',
	],
};
