// DSH can mount the preview or sign-in dialog after the sidebar. Wait for the
// exact button we used to disappear: the preview disables it while saving.
export async function dismissOnboarding(page) {
  const dialog = page.getByRole('dialog');
  const buttons = [
    dialog.filter({ hasText: /Preview Notice|预览/ }).getByRole('button', { name: /^(Continue|继续)$/ }),
    dialog.getByRole('button', { name: /^(Configure later|稍后配置)$/ }),
    page.getByRole('dialog', { name: /^(Get started|开始使用)$/ }).getByRole('button', { name: /^(Close|关闭)$/ }),
  ];
  let dismissed = false;
  for (const button of buttons) {
    if (!await button.isVisible()) continue;
    if (await button.isEnabled()) await button.click();
    await button.waitFor({ state: 'hidden' });
    dismissed = true;
  }
  return dismissed;
}
