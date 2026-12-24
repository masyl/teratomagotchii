/** A view that is not built yet: it says what it will be, shows in words what it will draw of the game as it is now, and has the page menu. */
import { paper } from './paper.js';
import { createStatus } from './status.js';
import { SHARED } from './strings.js';

/** strings: { en: { title, text }, fr: … } → the view (docs/VIEWS.md part 7.1). It says no sentence, so `plan` has none. */
export async function mountStub({ root, link, page }, strings) {
  const say = page.t(strings);
  const shared = page.t(SHARED);
  const box = document.createElement('main');
  box.className = 'stub';
  const style = document.createElement('style');
  style.textContent = `
    .stub { position: absolute; inset: 0; overflow: auto; box-sizing: border-box; padding: 20px 16px; background: var(--ground); color: var(--ink); line-height: 1.5; font-size: 14px; }
    .stub > * { max-width: 560px; }
    .stub h1 { font-size: 18px; margin: 16px 0 8px; }
    .status { display: grid; grid-template-columns: max-content 1fr; gap: 4px 12px; margin: 12px 0; }
    .status dt { color: var(--soft); } .status dt::first-letter { text-transform: uppercase; } .status dd { margin: 0; }`;
  const [title, text, now] = ['h1', 'p', 'p'].map((tag) => document.createElement(tag));
  const status = createStatus(page);
  const menu = page.menu();
  box.append(menu, title, text, now, status.element);
  root.append(style, box);

  const state = await link.ready;
  function draw(from) {
    title.textContent = say('title');
    text.textContent = say('text');
    now.textContent = shared('stub.now');
    status.draw(from);
  }
  draw(link.state ?? state);
  const onKey = (event) => page.key(event) && event.preventDefault();
  addEventListener('keydown', onKey);
  const off = [paper(box, page), link.on((turn) => draw(turn.state)), page.on(({ key }) => key === 'lang' && draw(link.state)), () => removeEventListener('keydown', onKey), () => menu.remove()];
  return {
    unmount() {
      off.forEach((each) => each());
      root.replaceChildren();
    },
    plan: () => null,
    settled: async () => {},
    shown: status.shown,
  };
}
