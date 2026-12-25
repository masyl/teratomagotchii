/**
 * The buttons of the bar for the checks, wherever this window has them (ARCHITECTURE §11): in a compact window most are in its drawer, and the hands are
 * folded to the one that is on. After the press the bar is as a wide one would be: only a popover that opened stays, and the drawer with it.
 */

/** page: a page, or a frame of it. press: how a button is pressed, `(locator) => locator.tap()` for a finger. */
export async function pressBar(page, name, press = (button) => button.click()) {
  const at = (id) => page.locator(`#hud [data-ui="${id}"]`);
  const [tools, button] = [at('tools'), at(name)];
  if (!(await tools.isVisible())) return press(button);
  if (name.startsWith('mode-')) {
    if (!(await page.locator('#hud .modes.open').count())) await press(page.locator('#hud .modes [aria-pressed="true"]'));
    return press(button);
  }
  // (What stands in an open popover is no button of the bar.)
  if (!(await page.locator(`#hud .tools [data-ui="${name}"]`).count()) || (await page.locator(`#hud .menu [data-ui="${name}"]`).count())) return press(button);
  if (!(await button.isVisible())) await press(tools);
  await press(button);
  if (name !== 'page-menu-open' && (await button.getAttribute('aria-expanded')) !== 'true') await press(tools);
  return undefined;
}

/** Opens the drawer of a compact window, for who measures what is in it, or shuts it. */
export async function showDrawer(page, open = true) {
  const tools = page.locator('#hud [data-ui="tools"]');
  if ((await tools.isVisible()) && ((await tools.getAttribute('aria-expanded')) === 'true') !== open) await tools.click();
}
