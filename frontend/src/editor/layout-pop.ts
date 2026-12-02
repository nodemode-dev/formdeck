import { el } from '../ui/dom';
import { boundEditor, Pop } from './slide-bg-menu';

class LayoutPop extends Pop {
  private grid: HTMLElement | null = null;
  private home: { parent: HTMLElement; next: Node | null; row: HTMLElement } | null = null;
  private refit: (() => void) | null = null;

  constructor() {
    super('fd-layout-pop', 'Layouts');
    this.root.appendChild(el('<div class="fd-pop-head">Layouts</div>'));
    this.root.addEventListener('click', (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-layout]')?.dataset.layout;
      const ed = boundEditor();
      if (!id || !ed) return;
      ed.run(`layout:${id}`);
      this.close(true);
    });
    this.root.addEventListener('keydown', (e) => {
      if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
      const cards = Array.from(this.root.querySelectorAll<HTMLButtonElement>('.fd-layout-card'));
      const at = cards.indexOf(document.activeElement as HTMLButtonElement);
      if (at < 0) return;
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' ? 2 : -2;
      const next = cards[at + step];
      if (!next) return;
      e.preventDefault();
      next.focus({ preventScroll: false });
    });
  }

  open(opener: HTMLElement, grid: HTMLElement, row: HTMLElement, refit: () => void): void {
    if (this.isOpen && this.opener === opener) { this.close(true); return; }
    this.close(false);
    const parent = grid.parentElement;
    if (!parent) return;
    this.grid = grid;
    this.refit = refit;
    this.home = { parent, next: grid.nextSibling, row };
    row.style.minHeight = `${row.offsetHeight}px`;
    move(this.root, grid, null);
    grid.classList.remove('is-compact');
    this.show(opener, opener);
    refit();
    this.fit(opener);
    grid.querySelector<HTMLElement>('.fd-layout-card.is-on')?.focus({ preventScroll: false });
  }

  private fit(anchor: HTMLElement): void {
    const gap = 4;
    const ribbon = document.querySelector<HTMLElement>('.fd-rb')?.getBoundingClientRect();
    const floor = Math.max(gap, ribbon && ribbon.height ? ribbon.bottom + gap : gap);
    const ceil = window.innerHeight - gap;
    const r = anchor.getBoundingClientRect();
    this.root.style.maxHeight = '';
    const h = this.root.offsetHeight;
    const below = ceil - (r.bottom + gap);
    const above = r.top - gap - floor;
    const down = h <= below || (h > above && below >= above);
    const room = Math.max(0, down ? below : above);
    const shown = Math.min(h, room);
    if (h > room) this.root.style.maxHeight = `${Math.round(room)}px`;
    const w = this.root.offsetWidth;
    const top = down ? r.bottom + gap : r.top - gap - shown;
    this.root.style.left = `${Math.round(Math.max(gap, Math.min(r.left, window.innerWidth - w - gap)))}px`;
    this.root.style.top = `${Math.round(Math.max(floor, Math.min(top, ceil - shown)))}px`;
  }

  close(refocus: boolean): void {
    const wasOpen = this.isOpen;
    super.close(refocus);
    if (!wasOpen || !this.grid || !this.home) return;
    const { parent, next, row } = this.home;
    this.grid.classList.add('is-compact');
    move(parent, this.grid, next && next.parentNode === parent ? next : null);
    row.style.minHeight = '';
    this.refit?.();
    this.grid = null;
    this.home = null;
  }
}

function move(parent: HTMLElement, node: HTMLElement, before: Node | null): void {
  const p = parent as HTMLElement & { moveBefore?: (n: Node, b: Node | null) => void };
  if (typeof p.moveBefore === 'function' && node.isConnected && parent.isConnected) p.moveBefore(node, before);
  else parent.insertBefore(node, before);
}

let pop: LayoutPop | null = null;

export function openLayoutPop(opener: HTMLElement, grid: HTMLElement, row: HTMLElement, refit: () => void): void {
  pop ??= new LayoutPop();
  pop.open(opener, grid, row, refit);
}
