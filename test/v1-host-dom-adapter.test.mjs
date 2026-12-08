import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { extractDeclarations } from './client-extract.mjs';

test('HOST_DOM centralizes host selectors and probeHostSurface reports available anchors safely', async () => {
  const source = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const { HOST_DOM, probeHostSurface } = runInNewContext(
    extractDeclarations(source, ['HOST_DOM', 'probeHostSurface']) + '\n({ HOST_DOM, probeHostSurface })'
  );

  assert.equal(Object.isFrozen(HOST_DOM), true);
  assert.equal(HOST_DOM.sessionContent('s-1'), '[data-conversation-content][data-conversation-session="s-1"]');
  assert.equal(HOST_DOM.sessionChatFlow('s-1'), '[data-conversation-session="s-1"] [data-chat-flow]');
  assert.deepEqual({ ...probeHostSurface(null, 's-1') }, {
    available: false,
    conversationContent: false,
    composerCard: false,
    composerSeat: false,
    rightbarCol: false,
    chatFlow: false,
  });

  const seen = [];
  const doc = {
    querySelector(sel) {
      seen.push(sel);
      return sel.includes('data-conversation-content') || sel.includes('data-composer-card') ? {} : null;
    },
  };
  const report = { ...probeHostSurface(doc, 's-1') };
  assert.deepEqual(report, {
    available: true,
    conversationContent: true,
    composerCard: true,
    composerSeat: false,
    rightbarCol: false,
    chatFlow: false,
  });
  assert.ok(seen.includes('[data-conversation-content][data-conversation-session="s-1"]'));
});
