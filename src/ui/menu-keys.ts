// Keyboard navigation shared by the menus (presets and language): the up and
// down arrows move between items, wrapping around, and Home and End jump to
// the first and the last.

export function mountMenuKeys(menu: HTMLElement, items: readonly HTMLElement[]) {
  menu.addEventListener("keydown", (event) => {
    const focusedIndex = items.indexOf(document.activeElement as HTMLElement);
    const targetIndexByKey: Record<string, number> = {
      ArrowDown: focusedIndex + 1,
      ArrowUp: focusedIndex - 1,
      Home: 0,
      End: items.length - 1,
    };
    const targetIndex = targetIndexByKey[event.key];
    if (targetIndex === undefined) return;
    event.preventDefault();
    const wrappedIndex = (targetIndex + items.length) % items.length;
    items[wrappedIndex]?.focus();
  });
}
