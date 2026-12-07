function installStyles() {
	if (typeof document === 'undefined' || document.querySelector('style[data-pp-ui]')) return;
	const style = document.createElement('style');
	style.dataset.ppUi = '';
	style.textContent = `
		[data-row-key^="session:sidechat:"], [data-conversation-session^="sidechat:"][data-conversation-content] { display: none !important; }
		.pp-launch.pp-side-trigger, .pp-wing-collapse {
			box-sizing: border-box; width: 36px; height: 36px; padding: 0; display: inline-grid; place-items: center;
			border-radius: 50%; corner-shape: round; border: .5px solid var(--dsw-alias-border-l2, rgba(127,127,127,.28));
			background: ${canvas}; color: var(--dsw-alias-label-primary, CanvasText); cursor: pointer;
		}
		.pp-side-trigger.pp-edge, .pp-wing-collapse { position: absolute; top: 50%; transform: translateY(-50%); z-index: 41; }
		.pp-side-trigger.pp-edge { right: 10px; }
		.pp-launch.pp-side-trigger:hover, .pp-wing-collapse:hover { background: var(--dsw-alias-interactive-bg-hover, ${layer}); }
		.pp-side-trigger[aria-disabled="true"] { opacity: .62; cursor: default; }
		.pp-wing-collapse:focus-visible { outline: 2px solid ${primary}; outline-offset: 2px; }
		.pp-wing-resize { position: absolute; top: 0; bottom: 0; width: 8px; z-index: 42; cursor: col-resize; background: transparent; touch-action: none; }
		.pp-wing-resize:hover, .pp-wing-resize:focus-visible { background: var(--dsw-alias-state-business-primary, ${primary}); opacity: .45; }
		.pp-wing-collapse[hidden], .pp-wing-resize[hidden] { display: none !important; }
		.pp-side-recovery:empty { display: none; }
		.pp-side-recovery-row { margin: 5px 0; padding: 6px; border: ${border}; border-radius: 8px; max-height: 160px; overflow: auto; }
		.pp-side-recovery-row p { white-space: pre-wrap; overflow-wrap: anywhere; margin: 5px 0; }
		[data-pp-wing-layout='push'] > [data-side='right'] { right: var(--pp-wing-inset, 0px); }
		.pp-wing-bound { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0;
			font-size: 11px; line-height: 17px; }
		.pp-header > .pp-side-identity { display: grid; gap: 2px; min-width: 0; }
		.pp-side-title { display: flex; align-items: center; gap: 6px; min-width: 0; line-height: 22px; }
		.pp-side-title strong { font-weight: 600; overflow: hidden; text-overflow: ellipsis; }
		.pp-header .pp-readonly { color: var(--dsw-alias-label-secondary, currentColor); background: transparent; }
		.pp-header > .pp-side-controls { gap: 2px; align-self: flex-start; }
		.pp-side-gauge-trigger { font-size: 18px !important; }
		.pp-drawer .pp-tool-progress { margin-block-start: 5px; }
		.pp-side-title :is(.pp-readonly,.pp-compat) { flex: none; }
		@media (max-width: 480px) {
			.pp-header > .pp-side-controls .pp-icon { inline-size: 38px; block-size: 38px; }
			.pp-drawer .pp-quick { grid-template-columns: 1fr; }
			.pp-drawer .pp-quick button { min-height: 34px; }
			.pp-composer-bar > .pp-keyboard-hint { display: none; }
			.pp-composer-bar > small.pp-keyboard-hint:not([hidden]) + .pp-send { margin-inline-start: auto; }
		}
		.pp-dot-turn { box-sizing: border-box; width: min(calc(100% - 32px), var(--dsh-chat-content-width, 748px)); margin-inline: auto; font-size: 12px; color: var(--dsw-alias-label-secondary); }
		.pp-dot-turn > button { display: block; margin-inline-start: auto; border-radius: 7px; }
		.pp-dot-turn > button:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, ${layer}); }
		.pp-dot-turn:empty { display: none; }
		.pp-dot-turn button { border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; padding: 3px 6px; }
		[data-pp-dot-placeholder] { display: flex; justify-content: flex-end; opacity: .72; }
		.pp-dot-recovery { white-space: pre-wrap; overflow-wrap: anywhere; padding: 6px 8px; border: ${border}; border-radius: 10px; }
		.pp-dot-worker { font-size: 12px; padding: 6px 10px; color: var(--dsw-alias-label-secondary); background: ${layer}; border-radius: 10px; }
		.pp-dot-worker-line { display: flex; align-items: center; gap: 8px; }
		.pp-dot-worker-line span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		.pp-dot-worker button { border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; }
		.pp-drawer { font: var(--dsh-content-font-size, 14px)/1.5 var(--dsw-font-family, system-ui); }
		.pp-drawer[hidden], .pp-drawer [hidden], .pp-launch[hidden] { display: none !important; }
		.pp-drawer:not([hidden]) { animation: pp-slide .2s ease-out; }
		@keyframes pp-slide { from { transform: translateX(100%); } }
		.pp-drawer.pp-side-motion { animation: none; }
		@media (prefers-reduced-motion: no-preference) {
			.pp-drawer.pp-side-motion {
				translate: 0; opacity: 1;
				transition: translate 180ms cubic-bezier(.2,.7,.2,1), opacity 180ms ease-out, display 180ms allow-discrete;
			}
			.pp-drawer.pp-side-motion[hidden] {
				translate: 100% 0; opacity: 0; pointer-events: none;
				transition-duration: 140ms;
			}
			@starting-style {
				.pp-drawer.pp-side-motion:not([hidden]) { translate: 100% 0; opacity: 0; }
			}
			.pp-edge.pp-rail-shift:not([hidden]) { animation: pp-rail-seat 100ms ease-out; }
			@keyframes pp-rail-seat { from { translate: -4px 0; } }
		}
		.pp-drawer button, .pp-launch { cursor: pointer; font: inherit; }
		.pp-icon-svg { width: 1.1em; height: 1.1em; flex: none; vertical-align: -.15em; }
		.pp-icon, .pp-send { display: inline-grid; place-items: center; }
		.pp-launch, .pp-pill, .pp-mode-segment > button { display: inline-flex; align-items: center; gap: 5px; }
		.pp-drawer button:disabled { opacity: .48; cursor: default; }
		.pp-drawer button:hover:not(:disabled), .pp-launch:hover { background: var(--dsw-alias-interactive-bg-hover, ${layer}); }
		.pp-drawer :focus-visible, .pp-launch:focus-visible, .pp-settings :focus-visible {
			outline: 2px solid var(--dsw-focus-ring-color, Highlight); outline-offset: 2px;
		}
		.pp-drawer :is(.pp-header,.pp-context-bar,.pp-gauge,.pp-tools,.pp-footer) { flex: 0 0 auto; }
		.pp-header { display: flex; align-items: center; gap: 6px; border-bottom: ${border}; justify-content: space-between; padding: 11px 14px 9px; white-space: nowrap; }
		.pp-header > div, .pp-context-bar, .pp-composer-bar { display: flex; align-items: center; gap: 6px; }
		.pp-header > div:last-child { flex: none; }
		.pp-title-mark { color: var(--dsw-alias-state-business-primary, ${primary}); }
		.pp-readonly { background: ${layer}; }
		.pp-context-bar { padding: 5px 12px; border-bottom: ${border}; background: ${layer}; }
		.pp-context-bar select, .pp-composer-bar select { flex: 1; min-width: 0; }
		.pp-ghost-select { font: inherit; font-size: 12px; padding: 3px 5px; border: 0; border-radius: 6px;
			background: transparent; color: inherit; cursor: pointer; text-overflow: ellipsis; }
		.pp-ghost-select:hover { background: var(--dsw-alias-interactive-bg-hover, ${layer}); }
		.pp-ghost-select :is(option,optgroup) { background-color: ${canvas}; }
		.pp-compat { background: var(--dsw-alias-state-warn-tertiary, rgba(217,119,6,.12)); }
		.pp-header .pp-readonly,.pp-header .pp-compat { border: 0; padding-inline: 5px; font-size: 10px; }
		.pp-icon { border: 0; background: transparent; color: inherit; padding: 0; width: 28px; height: 28px; border-radius: 8px; }
		.pp-gauge { margin: 8px 12px 0; padding: 8px 10px; background: ${layer}; border: ${border};
			border-radius: var(--dsw-radius-md, 12px); font-size: 11px; }
		.pp-gauge-toggle { font-family: ${mono} !important; font-variant-numeric: tabular-nums; }
		.pp-tools { align-self: flex-start; margin: 8px 14px 0; max-width: calc(100% - 28px); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		.pp-log { flex: 1 1 auto; overflow-y: auto; overscroll-behavior: contain; min-height: 0; display: flex; flex-direction: column; gap: 17px; padding: 14px;
			scrollbar-width: thin; scrollbar-color: var(--dsh-scrollbar-thumb, rgba(127,127,127,.36)) transparent; }
		.pp-welcome { margin: auto 0; text-align: center; }
		.pp-welcome p { max-width: 30ch; margin: 10px auto 14px; }
		.pp-mark { display: inline-grid; place-items: center; width: 42px; height: 42px; border-radius: 14px; background: ${layer}; font-size: 20px; }
		.pp-quick { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 6px; padding: 0 6px; }
		.pp-quick button { border-radius: 10px; text-align: start; min-height: 38px; }
		.pp-quick button:last-child:nth-child(odd) { grid-column: 1 / -1; }
		.pp-chip[data-recent-error]::before { content: ''; display: inline-block; width: 6px; height: 6px; margin-inline-end: 4px; border-radius: 50%; background: var(--dsw-alias-state-warn-primary, #d97706); }
		.pp-user { align-self: flex-end; max-width: 87%; padding: 8px 12px; border-radius: var(--dsw-radius-xl, 20px) var(--dsw-radius-xl, 20px) 6px var(--dsw-radius-xl, 20px); background: var(--dsw-specific-bubble, var(--dsw-alias-interactive-bg-hover, ${layer})); white-space: pre-wrap; overflow-wrap: anywhere; }
		.pp-advisor { align-self: flex-start; box-sizing: border-box; max-width: 95%; padding: 8px 12px;
			border-radius: var(--dsw-radius-xl, 20px) var(--dsw-radius-xl, 20px) var(--dsw-radius-xl, 20px) 6px;
			background: ${layer}; line-height: 1.65; overflow-wrap: anywhere; }
		.pp-advisor .pp-reply-actions { gap: 5px; margin-block-start: 7px; }
		.pp-advisor .pp-reply-actions button { font-size: 11px; }
		.pp-side-copy { border: 0; cursor: pointer; background: transparent; color: var(--dsw-alias-label-secondary, currentColor); }
		.pp-side-more-trigger { min-width: 28px; }
		.pp-side-more-panel { flex-basis: 100%; }
		.pp-side-more-panel[hidden] { display: none !important; }
		.pp-footer { padding: 0 10px 10px; }
		.pp-drawer :is(.pp-status,.pp-offline) { display: block; margin: 4px 6px; }
		.pp-drawer :is(.pp-status,.pp-offline,.pp-copy-error):empty { display: none; }
		.pp-status[data-busy]::before { content: ''; display: inline-block; width: 6px; height: 6px; border-radius: 50%;
			background: currentColor; margin-inline-end: 5px; animation: pp-pulse 1.2s ease-in-out infinite; }
		@keyframes pp-pulse { 50% { opacity: .35; } }
		/* Mirror the DSH composer skin, without routing SideChat into the main draft. */
		.pp-composer {
			box-sizing: border-box; border: 0; border-radius: var(--dsw-radius-panel, 20px);
			--dsw-elevation-stroke-color: var(--dsw-alias-border-l2);
			background: var(--dsw-specific-input-major, ${canvas}); box-shadow: var(--dsw-elevation-soft, none);
			display: flex; flex-direction: column; gap: 4px; padding-top: 7px;
		}
		.pp-composer textarea { display: block; box-sizing: border-box; width: 100%; min-height: 32px; border: 0;
			background: transparent; color: var(--dsw-alias-label-primary); caret-color: var(--dsw-alias-state-business-primary);
			resize: none; overflow-y: auto; padding: 4px 12px 0 14px;
			font: 400 var(--dsh-content-font-size, 14px)/calc(24px + var(--dsh-content-font-delta, 0px)) var(--dsw-font-family, system-ui);
		}
		.pp-composer textarea::placeholder { color: var(--dsw-alias-label-caption); opacity: 1; }
		.pp-drawer .pp-composer .pp-send { width: 34px; height: 34px; flex: none; padding: 0; border: 0;
			border-radius: 999px; corner-shape: round; background: ${primary}; color: #fff;
			transition: background-color .1s;
		}
		.pp-drawer .pp-composer .pp-send:disabled { opacity: .4; }
		.pp-drawer .pp-composer .pp-send:hover:not(:disabled), .pp-settings .pp-primary:hover {
			background: var(--dsw-alias-button-info-hover, ${primary});
		}
		.pp-drawer .pp-insert:hover { background: var(--dsw-alias-button-info-hover, ${primary}); }
		.pp-switch-notice { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 8px;
			margin: 8px 12px 0; padding: 3px 8px; border: .5px solid var(--dsw-alias-border-l2); border-radius: 10px;
			background: ${layer}; font-size: 12px; }
		.pp-md p { white-space: pre-wrap; margin: 0 0 .6rem; }
		.pp-md :last-child { margin-bottom: 0; }
		.pp-md ul { margin: .25rem 0 .6rem; padding-inline-start: 20px; list-style: disc; }
		.pp-md code { font: .92em ${mono}; padding: 1px 4px; border-radius: 4px; background: ${layer}; }
		.pp-md pre { margin: .45rem 0 .6rem; border: ${border}; border-radius: var(--dsw-radius-md, 12px); padding: 9px 10px; overflow-x: auto; background: ${markdownSurface}; }
		.pp-md pre code { background: transparent; padding: 0; white-space: pre; }
		.pp-settings { padding: 4px 2px; }
		.pp-settings > div:first-child { padding-bottom: 10px; border-bottom: ${border}; }
		.pp-settings > small { display: block; padding: 6px 0; }
		.pp-setting-row { display: flex; align-items: center; justify-content: space-between; gap: 12px;
			padding: 14px 0; border-bottom: .5px solid var(--dsw-alias-border-l2, rgba(127,127,127,.22)); font-size: 14px; }
		.pp-setting-row small { display: block; margin-top: 3px; font-size: 12px; font-weight: normal; }
		.pp-setting-row .pp-number { width: 6em; font-family: ${mono}; }
		.pp-switch { appearance: none; flex: none; margin: 0; width: 40px; height: 24px; padding: 2px; border: 0;
			border-radius: 100px; background: var(--dsw-alias-border-l3, #888); cursor: pointer; transition: background-color .15s ease; }
		.pp-switch::before { content: ''; display: block; width: 20px; height: 20px; background: #fff;
			border-radius: 50%; box-shadow: 0 1px 3px rgba(0,0,0,.22); transition: transform .15s ease; }
		.pp-switch:checked { background: var(--dsw-alias-state-business-primary, ${primary}); }
		.pp-switch:checked::before { transform: translateX(16px); }
		.pp-switch:disabled { opacity: .5; cursor: default; }
		.pp-disclosure { margin-top: 10px; background: ${layer}; padding: 12px; border-radius: var(--dsw-radius-md, 12px); }
		.pp-disclosure[open] > summary { margin-bottom: 10px; }
		.pp-mode-dock { display: grid; justify-items: center; gap: 10px; margin: 8px 0; font: 13px/1.4 var(--dsw-font-family, system-ui); }
		.pp-suggestions { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6px; }
		.pp-pill, .pp-mode-segment > button { font: inherit; color: inherit; cursor: pointer; }
		.pp-pill { padding: 4px 10px; border-radius: 999px; border: .5px solid var(--dsw-alias-border-l2, rgba(127,127,127,.22)); background: ${canvas}; }
		.pp-pill:hover, .pp-mode-segment > button:hover { background: ${layer}; }
		.pp-mode-segment { position: relative; display: flex; flex-wrap: wrap; justify-content: center; gap: 2px;
			padding: 3px; border: .5px solid var(--dsw-alias-border-l2); background: ${layer}; border-radius: 999px; }
		.pp-mode-segment > button { padding: 5px 10px; border: .5px solid transparent; border-radius: 999px; background: transparent; }
		.pp-mode-segment > button[aria-pressed="true"] { background: ${canvas}; font-weight: 600;
			border-color: var(--dsw-alias-border-l2); box-shadow: 0 1px 3px rgba(0,0,0,.09); }

		/* New-session layout. Native workspace and composer remain mounted. */
		[class*="_composerHero"]:has(> [data-slot="conversation.input.dock"] > .pp-ui-preview) {
			display: grid; grid-template-columns: max-content minmax(0,1fr); align-items: center;
			column-gap: 12px; row-gap: 12px; width: min(100%, 752px); max-width: 752px;
		}
		[class*="_composerHero"]:has(> [data-slot="conversation.input.dock"] > .pp-ui-preview) > :first-child {
			grid-area: 1 / 1 / 2 / -1; justify-self: center; margin-bottom: 20px;
		}
		[class*="_composerHero"]:has(> [data-slot="conversation.input.dock"] > .pp-ui-preview) > :has(> [data-slot="conversation.hero.agentPreset"]) {
			grid-area: 2 / 1 / 3 / 2; justify-self: start; margin: 0; width: auto; min-width: 0;
		}
		[class*="_composerHero"]:has(> [data-slot="conversation.input.dock"] > .pp-ui-preview) [data-slot="conversation.hero.agentPreset"] { display: none !important; }
		[class*="_composerHero"]:has(> [data-slot="conversation.input.dock"] > .pp-ui-preview) > [data-slot="conversation.composer.bar"] {
			display: block !important; grid-area: 3 / 1 / 4 / -1; width: 100%;
		}
		[class*="_composerHero"]:has(.pp-ui-preview) [data-composer-card] { width: 100%; }
		[class*="_composerHero"]:has(.pp-ui-preview) [data-composer-card] [contenteditable="true"] { min-height: 48px; }
		[class*="_composerHero"]:has(.pp-ui-preview[data-pp-ui-readonly="true"]) [data-composer-card] button:is([aria-label^="访问模式"],[aria-label^="Access mode"]) { display: none; }
		.pp-mode-dock.pp-ui-preview { display: contents; }
		.pp-ui-preview .pp-mode-segment {
			grid-area: 2 / 1 / 3 / -1; display: grid;
			grid-template-columns: minmax(0,1fr) repeat(2,60px) minmax(0,1fr);
			justify-self: stretch; align-items: center; margin-block: 6px;
			pointer-events: none; min-width: 0; padding: 0; gap: 8px; border: 0; background: transparent;
			font: 500 13px/20px var(--dsw-font-family, system-ui);
		}
		.pp-ui-preview .pp-mode-segment > button {
			position: relative; justify-content: center; pointer-events: auto;
			min-height: 36px; padding: 6px 12px; border-radius: 8px;
			color: var(--dsw-alias-label-secondary, inherit);
		}
		.pp-ui-preview .pp-mode-segment > button[data-pp-mode="chat"] { grid-column: 2; }
		.pp-ui-preview .pp-mode-segment > button[data-pp-mode="work"] { grid-column: 3; }
		.pp-ui-preview .pp-mode-segment > button[aria-pressed="true"] {
			color: var(--dsw-alias-label-primary, inherit); background: transparent;
			font-weight: 650; border-color: transparent; box-shadow: none;
		}
		.pp-ui-preview .pp-mode-segment > button[aria-pressed="true"]::after {
			content: ''; position: absolute; inset: auto 12px 1px; height: 2px;
			background: currentColor; border-radius: 2px;
		}
		.pp-ui-preview .pp-mode-segment > button:hover {
			background: ${layer}; color: var(--dsw-alias-label-primary, inherit);
		}
		.pp-ui-preview .pp-mode-segment > button[aria-expanded] {
			grid-column: 4; justify-self: start; justify-content: start; gap: 3px;
			min-width: 32px; max-width: 100%; padding-inline: 5px;
		}
		.pp-ui-preview .pp-work-preset-label { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
		.pp-ui-preview .pp-mode-segment > button[aria-expanded] svg { flex: none; }
		.pp-ui-preview .pp-work-access { flex: none; white-space: nowrap; font: 400 11px/16px var(--dsw-font-family,system-ui); color: var(--dsw-alias-label-secondary); }
		.pp-ui-preview .pp-suggestions {
			grid-area: 4 / 1 / 5 / -1; justify-content: center; margin: 0;
			padding-inline: 4px; gap: 2px 10px; min-width: 0;
			font: 500 12px/18px var(--dsw-font-family, system-ui);
		}
		.pp-ui-preview .pp-suggestions > .pp-pill {
			display: inline-flex; align-items: center; gap: 4px;
			min-height: 32px; padding: 4px 8px; border-radius: 8px;
			border: 0; background: transparent; color: var(--dsw-alias-label-secondary, inherit);
		}
		.pp-ui-preview .pp-suggestions > .pp-pill > span { opacity: .72; }
		.pp-ui-preview .pp-suggestions > .pp-pill:hover { background: ${layer}; color: var(--dsw-alias-label-primary, inherit); }
		.pp-ui-preview :is(.pp-pill, .pp-mode-segment > button):focus-visible { outline-offset: 2px; z-index: 1; }
		.pp-draft-notice { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; min-width: 0; overflow-wrap: anywhere; }
		.pp-ui-preview .pp-draft-notice { grid-area: 5 / 1 / 6 / -1; padding-inline: clamp(12px, 2.5vw, 27px); }
		.pp-ui-preview > [role="alert"] { grid-area: 5 / 1 / 6 / -1; }
		.pp-ui-preview .pp-mode-popover { pointer-events: auto; left: 50%; right: auto; transform: translateX(-50%); }
		@media (max-width: 540px) {
			[class*="_composerHero"]:has(> [data-slot="conversation.input.dock"] > .pp-ui-preview) { row-gap: 11px; }
			.pp-ui-preview .pp-mode-segment { grid-row: 3; }
			[class*="_composerHero"]:has(> [data-slot="conversation.input.dock"] > .pp-ui-preview) > [data-slot="conversation.composer.bar"] { grid-row: 4 / 5; }
			.pp-ui-preview .pp-suggestions { grid-row: 5 / 6; }
			.pp-ui-preview > :is(.pp-draft-notice, [role="alert"]) { grid-row: 6 / 7; }
		}
		@media (max-width: 380px) {
			.pp-ui-preview .pp-suggestions { min-height: 66px; align-content: start; }
			.pp-ui-preview .pp-mode-segment .pp-work-access {
				max-width: calc(100% - 20px); white-space: normal; overflow-wrap: anywhere; line-height: 12px;
			}
			.pp-ui-preview .pp-mode-popover { box-sizing: border-box; inset-inline: 0; min-width: 0; transform: none; }
		}
		.pp-mode-dock button:disabled { opacity: .5; cursor: default; }
		.pp-mode-popover { position: absolute; z-index: 992; inset: calc(100% + 5px) 0 auto auto;
			min-width: min(260px, 84vw); max-width: 88vw; padding: 9px; border: .5px solid var(--dsw-alias-border-l2);
			max-height: min(60vh, 420px); overflow: auto;
			background: ${canvas}; border-radius: var(--dsw-radius-md, 12px); box-shadow: var(--dsw-elevation-prominent, var(--dsw-elevation-soft)); }
		.pp-mode-popover details { margin-top: 5px; border-top: ${border}; padding-top: 6px; }
		.pp-mode-popover summary { cursor: pointer; padding: 4px; }
		.pp-mode-option { display: flex; gap: 8px; justify-content: space-between; text-align: start;
			width: 100%; padding: 6px; border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; }
		.pp-mode-option:hover, .pp-mode-option[aria-pressed="true"] { background: ${layer}; border-radius: 7px; }
		.pp-mode-option small { display: block; font-size: 11px; color: var(--dsw-alias-label-secondary); }
		.pp-option-meta { text-align: end; white-space: nowrap; }
		.pp-option-meta .pp-readonly { border-radius: 999px; padding-inline: 5px; }
		.pp-dot-memory, .pp-session-hud { position: relative; }
		/* Only the assistant's own title row carries this identity. */
		[class$="_header"]:has(.pp-assistant-identity) { border-bottom: 0; }
		header:has(.pp-assistant-identity) :is([data-conversation-tabs], [class$="_tabs"]:has([data-conversation-tabs])) { display: none; }
		[class$="_titleRow"]:has(.pp-assistant-identity) {
			position: relative; min-height: 108px; align-items: flex-start;
		}
		[class$="_titleRow"]:has(.pp-assistant-identity) > [class$="_titleCluster"] > [class$="_crumbs"],
		[class$="_titleRow"]:has(.pp-assistant-identity) [class$="_headerActions"] span[class$="_label"][title="持续对话、规划和工程编排"] { display: none; }
		[class$="_titleRow"]:has(.pp-assistant-identity) > :is([class$="_titleCluster"],[class$="_headerUtilities"],[data-conversation-header-corner]) { min-height: 30px; }
		.pp-assistant-identity {
			position: absolute; inset-block-start: 5px; inset-inline-start: 50%; transform: translateX(-50%);
			display: grid; justify-items: center; gap: 1px; margin: 0; padding: 0; pointer-events: none;
			color: var(--dsw-alias-label-primary); font: 600 14px/22px var(--dsw-font-family, system-ui);
		}
		.pp-assistant-face { display: grid; place-items: center; width: 80px; height: 80px; }
		.pp-assistant-face :is(picture,img) { display: block; width: 100%; height: 100%; image-rendering: pixelated; }
		.pp-assistant-name { padding: 0; }
		[class$="_titleRow"]:has(.pp-assistant-identity[data-pp-compact]) { min-height: 54px; align-items: center; }
		.pp-assistant-identity[data-pp-compact] {
			inset-block-start: 50%; transform: translate(-50%, -50%);
			display: flex; align-items: center; gap: 7px; white-space: nowrap;
		}
		.pp-assistant-identity[data-pp-compact] .pp-assistant-face { width: 36px; height: 36px; }
		@media (max-width: 680px) {
			[class$="_titleRow"]:has(.pp-assistant-identity) { min-height: 127px; }
			.pp-assistant-identity { inset-block-start: 33px; }
			.pp-assistant-face { width: 66px; height: 66px; }
			[class$="_titleRow"]:has(.pp-assistant-identity[data-pp-compact]) { min-height: 56px; }
		}
		/* Only Assistant replaces native activity chrome. */
		[data-conversation-content]:has([data-pp-dot-control])
			:is([data-composer-stat], [data-composer-stats], [data-chat-running],
			[data-chat-flow-kind="turn-process"]:has(button[data-turn-process] [class$="_durationNumber"]),
			[data-step-process][data-chat-group-key], [data-chat-group-part="reasoning"], [data-chat-flow-kind="tool-call"], [data-chat-flow-kind="system-prompt"],
			[data-chat-flow-kind="assistant-step"] div:has(> .lcKema_root),
			[data-composer-card] button[class*="_primary"]:has(svg rect)) { display: none; }
		[data-conversation-content]:has([data-pp-dot-control])
			[data-chat-flow-kind="assistant-step"]:not([data-chat-group-part="reasoning"]) .hWmORq_body:not(:empty):not(:has(> div:only-child > .lcKema_root)),
		.pp-dot-ellipsis {
			box-sizing: border-box; width: fit-content; max-width: min(calc(var(--dsh-chat-content-width, 748px) * .702), 82%);
			border-radius: var(--dsw-radius-xl); padding: 10px 16px; background: ${layer};
			line-height: calc(22px + var(--dsh-content-font-delta, 0px)); overflow-wrap: anywhere;
		}

		.pp-dot-ellipsis { order: 999999; }
		.pp-session-hud { display: flex; align-items: center; gap: 4px; font-size: 12px; }
		.pp-hud-readonly { cursor: default; color: var(--dsw-alias-label-secondary); }
		.pp-session-hud [data-tone="warn"] { color: var(--dsw-alias-state-warn-primary, #9b5900); }
		.pp-session-hud [data-tone="trigger"] { color: var(--dsw-alias-state-error-primary, #b23b49); }
		.pp-hud-panel { min-width: min(310px, 84vw); white-space: normal; }
		.pp-hud-panel ul { list-style: none; padding: 0; }
		.pp-hud-panel li { border-top: .5px solid var(--dsw-alias-border-l2); padding: 4px 0; overflow-wrap: anywhere; }
		.pp-hud-panel li small { display: block; color: var(--dsw-alias-label-secondary); }
		.pp-hud-panel progress { max-width: 75%; accent-color: ${primary}; }

		.pp-handoff-toast { box-sizing: border-box; position: fixed; z-index: 1000; pointer-events: none;
			inset-block-start: max(60px, env(safe-area-inset-top)); inset-inline: 12px; margin-inline: auto;
			inline-size: max-content; max-inline-size: calc(100vw - 24px); padding: 9px 14px;
			border: ${border}; border-radius: var(--dsw-radius-md, 12px); background: ${canvas};
			color: var(--dsw-alias-label-primary, CanvasText); font-size: 13px; line-height: 1.4;
			box-shadow: 0 5px 18px rgba(0,0,0,.15); overflow-wrap: anywhere; }
		.pp-handoff-toast:empty { opacity: 0; }
		.pp-handoff { box-sizing: border-box; min-inline-size: 0; max-inline-size: 100%; }
		.pp-handoff-header { position: relative; }
		.pp-handoff-trigger, .pp-handoff-action { box-sizing: border-box; display: inline-flex; align-items: center; gap: 7px;
			min-block-size: 34px; padding: 5px 10px; border: 0; border-radius: var(--dsw-radius-sm, 8px);
			color: inherit; background: transparent; font: inherit; text-align: start; cursor: pointer; }
		.pp-handoff-trigger { color: var(--dsw-alias-label-secondary, currentColor); font-weight: 550; }
		.pp-handoff-trigger .pp-icon-svg { flex: none; inline-size: 14px; block-size: 14px; }
		.pp-handoff-trigger .pp-icon-svg:last-child { inline-size: 11px; }
		.pp-handoff-trigger[aria-expanded="true"] .pp-icon-svg:last-child { transform: rotate(180deg); }
		.pp-handoff-trigger small { font-size: .85em; font-weight: 400; }
		.pp-handoff-trigger:hover, .pp-handoff-trigger[aria-expanded="true"], .pp-handoff-action:hover {
			background: var(--dsw-alias-interactive-bg-hover, ${layer}); }
		.pp-handoff-action:disabled { opacity: .55; cursor: default; }
		.pp-handoff-card { box-sizing: border-box; display: grid; gap: 10px; min-inline-size: 0;
			inline-size: min(100%, 440px); max-inline-size: 100%; margin-block-start: 5px;
			padding: 12px 14px; color: var(--dsw-alias-label-primary, currentColor);
			border: ${border}; border-radius: var(--dsw-radius-md, 12px); background: ${canvas};
			font-size: 13px; line-height: 1.5; text-align: start; white-space: normal; }
		.pp-handoff:not(.pp-handoff-header) .pp-handoff-card { inline-size: min(400px, calc(100vw - 40px)); }
		.pp-handoff-card.pp-hud-panel { inline-size: min(420px, calc(100vw - 24px)); max-inline-size: calc(100vw - 24px);
			max-height: min(56vh, 380px); margin: 0; }
		.pp-handoff-note { margin: 0; font-size: 12px; color: var(--dsw-alias-label-secondary, currentColor); overflow-wrap: anywhere; }
		.pp-handoff-excerpt { margin: 0; padding: 9px 11px; max-block-size: min(26vh, 190px); overflow: auto;
			border-radius: var(--dsw-radius-sm, 8px); background: ${layer}; color: inherit;
			font: inherit; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }
		.pp-handoff-actions, .pp-dot-recovery-actions { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
		.pp-handoff-actions:empty { display: none; }
		.pp-handoff :focus-visible, .pp-dot-recovery-card :focus-visible { outline: 2px solid var(--dsw-focus-ring-color, Highlight); outline-offset: 2px; }
		.pp-dot-loading-text { text-align: center; margin: 38px 16px; color: var(--dsw-alias-label-secondary, currentColor); }
		.pp-dot-recovery-card { box-sizing: border-box; inline-size: min(calc(100% - 32px), 440px);
			margin: clamp(24px, 10vh, 88px) auto 20px; padding: clamp(16px, 4vw, 26px); display: grid; gap: 12px;
			color: var(--dsw-alias-label-primary, currentColor); background: ${canvas};
			border: ${border}; border-radius: var(--dsw-radius-lg, 16px); line-height: 1.5; }
		.pp-dot-recovery-emblem { display: grid; place-items: center; inline-size: 34px; block-size: 34px;
			border-radius: 9px; background: ${layer}; color: var(--dsw-alias-label-secondary, currentColor); }
		.pp-dot-recovery-emblem .pp-icon-svg { inline-size: 18px; block-size: 18px; }
		.pp-dot-recovery-card h2 { margin: 0; font-size: 20px; font-weight: 620; line-height: 1.35; overflow-wrap: anywhere; }
		.pp-dot-recovery-context { margin: 0; font-size: 13px; color: var(--dsw-alias-label-secondary, currentColor); overflow-wrap: anywhere; }
		.pp-dot-recovery-facts { display: grid; gap: 0; margin: 2px 0; border-block: ${border}; font-size: 13px; }
		.pp-dot-recovery-facts > div { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 2px 8px; padding: 8px 0; }
		.pp-dot-recovery-facts > div + div { border-block-start: ${border}; }
		.pp-dot-recovery-facts dd { margin: 0; color: var(--dsw-alias-label-secondary, currentColor); }
		.pp-dot-recovery-actions { justify-content: flex-end; padding-block-start: 2px; }
		.pp-action-primary { padding-inline: 14px; font-weight: 580; color: var(--dsw-alias-button-info-label, white);
			background: ${primary}; }
		.pp-action-primary:not(:disabled):hover { background: var(--dsw-alias-button-info-fill-hover, ${primary}); }
		@media (max-width: 600px) {
			.pp-handoff-trigger, .pp-handoff-action { min-block-size: 44px; }
			.pp-handoff-card.pp-hud-panel { position: fixed; inset: 65px 12px auto; inline-size: auto; }
			.pp-dot-recovery-card { margin-block-start: 24px; }
		}
		.pp-dot-memory .pp-mode-popover { max-height: 50vh; overflow: auto; min-width: min(340px, 84vw); }
		.pp-memory-pane { display: grid; gap: 8px; white-space: normal; }
		.pp-dot-memory .pp-dot-options-list { min-width: min(192px, 80vw); }
		.pp-dot-options-trigger { width: 32px; height: 30px; padding: 0; border: 0; border-radius: 7px;
			display: inline-grid; place-items: center; background: transparent; color: var(--dsw-alias-label-secondary, currentColor); cursor: pointer; }
		.pp-dot-options-trigger:hover, .pp-dot-options-trigger[aria-expanded="true"], .pp-dot-option:hover {
			background: var(--dsw-alias-interactive-bg-hover, ${layer}); }
		.pp-dot-option { display: flex; gap: 8px; align-items: center; width: 100%; text-align: left; padding: 7px 8px;
			border: 0; border-radius: 7px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
		.pp-dot-options-heading { display: flex; gap: 6px; align-items: center; }
		.pp-dot-options-heading h4 { margin: 0; }
		.pp-dot-stats-list { margin: 0; padding-inline-start: 24px; }
		/* Archive ordinary context readings in Assistant options, not urgent warnings. */
		header:has(.pp-assistant-identity) [data-powerpack-hud="watermark"]:not([data-tone]) { display: none; }
		.pp-memory-pane textarea { box-sizing: border-box; width: 100%; max-height: 26vh; resize: vertical; padding: 7px;
			border: .5px solid var(--dsw-alias-border-l2); border-radius: 8px; background: ${layer}; color: inherit; font: 12px ${mono}; }
		.pp-memory-pane .pp-md { overflow-wrap: anywhere; }
		.pp-mode-dock :focus-visible, .pp-dot-memory :focus-visible, .pp-session-hud :focus-visible { outline: 2px solid var(--dsw-focus-ring-color, Highlight); }
		[data-composer-card] [class$="_row"]:has(>[class$="_tools"]) {
			border-top: .5px solid var(--dsw-alias-border-l1, rgba(127,127,127,.16)); padding-top: 8px;
		}
		:is([data-composer-card] button[aria-haspopup="menu"][class$="_trigger"], .pp-composer-bar select.pp-model-pill) {
			border: 0; box-shadow: none; background: transparent; border-radius: 6px; padding-inline: 8px; min-height: 28px;
			font-family: inherit; font-size: var(--dsh-content-font-size-secondary,13px); font-weight: 400;
		}
		:is([data-composer-card] button[aria-haspopup="menu"][class$="_trigger"], .pp-composer-bar select.pp-model-pill):hover:not(:disabled),
		[data-composer-card] button[aria-haspopup="menu"][class$="_trigger"][aria-expanded="true"] {
			background: var(--dsw-alias-interactive-bg-hover, ${layer});
		}
		:is([data-composer-card] button[aria-haspopup="menu"][class$="_trigger"], .pp-composer-bar select.pp-model-pill):focus-visible {
			outline: 2px solid var(--dsw-focus-ring-color, Highlight); outline-offset: 1px;
		}
		.pp-composer-bar { gap: 10px; padding: 2px 8px 6px; min-width: 0; }
		.pp-side-model { position: relative; display: block; flex: 0 1 auto; min-width: 0; max-width: 100%; }
		.pp-composer-bar .pp-side-model select.pp-model-pill { display: block; width: 100%; max-width: 100%;
			height: 28px; padding: 0 26px 0 8px; appearance: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--dsw-alias-label-secondary);
			font: 400 13px/20px var(--dsw-font-family, system-ui); border-radius: var(--dsw-radius-sm, 6px);
		}
		.pp-side-model select.pp-model-pill:disabled { color: var(--dsw-alias-label-dimmed); cursor: default; }
		.pp-side-model svg { position: absolute; inset-inline-end: 7px; top: 50%; transform: translateY(-50%);
			color: var(--dsw-alias-label-caption); width: 16px; height: 16px; pointer-events: none;
		}
		.pp-side-model select:open + svg { transform: translateY(-50%) rotate(180deg); }
		.pp-composer-bar > small { font-size: 11px; color: var(--dsw-alias-label-caption); white-space: nowrap; }
		.pp-composer-bar > small { margin-inline-start: auto; }
		.pp-composer-bar > .pp-send { margin-inline-start: auto; }
		.pp-composer-bar > small:not([hidden]) + .pp-send { margin-inline-start: 0; }
		[id$="-menu"][class$="_menu"] { border-radius: var(--dsw-radius-md, 12px); }
		@supports (appearance: base-select) {
			.pp-composer-bar .pp-side-model select.pp-model-pill, .pp-model-pill::picker(select) { appearance: base-select; }
			.pp-model-pill::picker-icon { display: none; }
			.pp-model-pill::picker(select) { border: ${border}; color: inherit; background: ${canvas};
				border-radius: var(--dsw-radius-md, 12px); padding: 4px; }
			.pp-model-pill option { border-radius: 6px; padding: 5px; }
			.pp-model-pill option:hover { background: ${layer}; }
		}
		@media (max-width: 370px) { .pp-header { gap: 4px; padding-inline: 8px; } .pp-composer-bar small { display: none; } .pp-composer-bar > small:not([hidden]) + .pp-send { margin-inline-start: auto; } }
		@media (prefers-reduced-motion: reduce) { .pp-drawer:not([hidden]), .pp-status[data-busy]::before { animation: none; } }
	`;
	document.head.append(style);
	return () => style.remove();
}
