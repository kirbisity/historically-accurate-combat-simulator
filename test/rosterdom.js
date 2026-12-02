// Just enough DOM for the roster page (rosterview.js), for the weapon and unit roster tests: elements with children, classes,
// datasets, clicks and a querySelector by class or data-id; `withRosterDom(run)` runs with it in place of the page's.

export function fakeRosterDom() {
  const make = (tag) => {
    const node = {
      tag, children: [], className: '', dataset: {}, style: {}, parent: null, textContent: '', value: '',
      append(...items) { for (const item of items) { if (item && typeof item === 'object') item.parent = node; node.children.push(item); } },
      replaceChildren(...items) { node.children = []; node.append(...items); },
      remove() { if (node.parent) node.parent.children = node.parent.children.filter((child) => child !== node); node.parent = null; },
      addEventListener() {}, focus() {}, scrollIntoView() {},
      all(match, found = []) { if (match(node)) found.push(node); node.children.forEach((child) => child?.all?.(match, found)); return found; },
      querySelector(selector) {
        const id = selector.match(/^\[data-id="(.*)"\]$/)?.[1];
        const match = id ? (each) => each.dataset.id === id : (each) => String(each.className).split(' ').includes(selector.slice(1));
        return node.children.flatMap((child) => child?.all?.(match) ?? [])[0] ?? null;
      },
    };
    return node;
  };
  const body = make('body');
  return { document: { body, createElement: make, querySelector: (selector) => body.querySelector(selector) }, body };
}

export async function withRosterDom(run) {
  const kept = { document: globalThis.document, window: globalThis.window, CSS: globalThis.CSS };
  const dom = fakeRosterDom();
  globalThis.document = dom.document;
  globalThis.window = { addEventListener() {}, removeEventListener() {} };
  globalThis.CSS = { escape: (text) => text };
  try {
    await run(dom);
  } finally {
    Object.assign(globalThis, kept);
  }
}

/** The roster page's entry buttons. */
export const rosterButtons = (page) => page.all((node) => String(node.className).startsWith('roster-entry'));
