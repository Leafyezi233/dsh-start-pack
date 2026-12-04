import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeBuildPromptContexts } from '../lib/prompt-context-boundary.js';

test('pp-build preserves a valid native assembly exactly', () => {
	const assembly = Object.freeze({ contexts: Object.freeze([
		{ name: 'harness:source', text: '', interpolate: false },
		{ name: 'working-directory:current', text: 'required text', interpolate: false },
	]) });
	assert.strictEqual(normalizeBuildPromptContexts(assembly), assembly);
	assert.equal(normalizeBuildPromptContexts(undefined), undefined);
});

test('an absent informational host hint becomes empty text without mutation', () => {
	const hint = Object.freeze({ name: 'app:web-surface', interpolate: false });
	const policy = Object.freeze({ name: 'sandbox:policy', text: 'read-only', interpolate: false });
	const assembly = Object.freeze({ contexts: Object.freeze([hint, policy]), sections: [] });
	const warned = [];
	const result = normalizeBuildPromptContexts(assembly, name => warned.push(name));
	assert.deepEqual(warned, ['app:web-surface']);
	assert.deepEqual(result.contexts[0], { ...hint, text: '' });
	assert.strictEqual(result.contexts[1], policy);
	assert.strictEqual(result.sections, assembly.sections);
	assert.equal(Object.hasOwn(hint, 'text'), false);
});

test('malformed unknown or required literal context fails closed, without logging its payload', () => {
	for (const context of [
		{ name: 'working-directory:current' },
		{ name: 'third-party:unknown' },
		{ name: 'harness:source', required: true },
		{ name: 'app:web-surface', text: { secret: 'not logged' } },
	]) {
		assert.throws(() => normalizeBuildPromptContexts({ contexts: [{ ...context, interpolate: false }] }), error =>
			error.message.includes(context.name) && error.message.includes('before sending the next request') && !error.message.includes('not logged'));
	}
});
