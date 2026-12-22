import { Component, input, output, signal, effect, ElementRef, viewChild, AfterViewInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import type { GameState, Tile } from '../../models/game.models';
import { DiceComponent } from '../dice/dice.component';

@Component({
  selector: 'app-board',
  standalone: true,
  imports: [CommonModule, DiceComponent],
  templateUrl: './board.component.html',
  styleUrl: './board.component.css'
})
export class BoardComponent implements AfterViewInit, OnDestroy {
  state = input.required<GameState>();
  selected = input<Tile | null>(null);
  selectSpace = output<Tile>();
  hoverSpace = output<Tile | null>();
  viewport = viewChild<ElementRef<HTMLDivElement>>('viewport');
  boardEl = viewChild<ElementRef<HTMLDivElement>>('boardEl');
  overview = signal(false);
  transform = signal('translate(0px,0px) scale(1)');
  private lastPos = -1;
  private ro?: ResizeObserver;

  constructor() {
    effect(() => {
      const s = this.state();
      const p = s.players[s.current];
      if (!p) return;
      const pos = p.position;
      const ov = this.overview(); // track
      if (pos !== this.lastPos || ov !== undefined) {
        const changed = pos !== this.lastPos;
        this.lastPos = pos;
        setTimeout(() => this.updateCamera(changed), 50);
      }
    });
  }

  ngAfterViewInit() {
    setTimeout(() => this.updateCamera(false), 0);
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => this.updateCamera(false));
      const vp = this.viewport()?.nativeElement;
      if (vp) this.ro.observe(vp);
    }
  }
  ngOnDestroy() { this.ro?.disconnect(); }

  toggleOverview() {
    this.overview.set(!this.overview());
    setTimeout(() => this.updateCamera(false), 30);
  }

  private updateCamera(animate: boolean) {
    const vp = this.viewport()?.nativeElement;
    const board = this.boardEl()?.nativeElement;
    if (!vp || !board) return;
    const s = this.state();
    const pos = s.players[s.current]?.position ?? 0;

    if (this.overview()) {
      const bw = board.offsetWidth;
      const bh = board.offsetHeight;
      const vw = vp.clientWidth;
      const vh = vp.clientHeight;
      const scale = Math.min(vw / bw, vh / bh, 1) * 0.98;
      const tx = (vw - bw * scale) / 2;
      const ty = (vh - bh * scale) / 2;
      this.transform.set(`translate(${tx}px, ${ty}px) scale(${scale})`);
      return;
    }

    // camera follow mode
    const scale = 1;
    const tile = board.querySelector(`[data-tile="${pos}"]`) as HTMLElement | null;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    const bw = board.offsetWidth;
    const bh = board.offsetHeight;
    let tx = 0; let ty = 0;
    if (tile) {
      const cx = tile.offsetLeft + tile.offsetWidth / 2;
      const cy = tile.offsetTop + tile.offsetHeight / 2;
      tx = vw / 2 - cx * scale;
      ty = vh / 2 - cy * scale;
    }
    // clamp
    const minX = Math.min(0, vw - bw * scale);
    const minY = Math.min(0, vh - bh * scale);
    tx = Math.max(minX, Math.min(0, tx));
    ty = Math.max(minY, Math.min(0, ty));
    this.transform.set(`translate(${tx}px, ${ty}px) scale(${scale})`);
  }

  gridPos(id: number) {
    if (id <= 10) return { r: 11, c: 11 - id };
    if (id <= 20) return { r: 11 - (id - 10), c: 1 };
    if (id <= 30) return { r: 1, c: 1 + (id - 20) };
    return { r: 1 + (id - 30), c: 11 };
  }
  spaceStyle(id: number) { const p = this.gridPos(id); return { 'grid-column': ''+p.c, 'grid-row': ''+p.r }; }
  groupColor(g?: string) {
    const map: Record<string,string> = { brown:'var(--brown)', lightblue:'var(--lightblue)', pink:'var(--pink)', orange:'var(--orange)', red:'var(--red)', yellow:'var(--yellow)', green:'var(--green)', darkblue:'var(--darkblue)' };
    return g ? (map[g] || '#ccc') : 'transparent';
  }
  ownerColor(id:number){ const o=this.state().ownership[id]; if(!o) return 'transparent'; const p=this.state().players.find(x=>x.id===o.owner); return p?.color || 'transparent'; }
  playersOn(id:number){ return this.state().players.filter(p=>!p.bankrupt && p.position===id); }
  icon(sp: Tile){
    if(sp.type==='chance') return '?'; if(sp.type==='community') return '🎁'; if(sp.type==='station') return '🚂';
    if(sp.type==='utility') return sp.name.includes('Eau') ? '💧' : '💡';
    if(sp.type==='gotojail') return '👮'; if(sp.type==='jail') return '🔒'; if(sp.type==='free') return '🌸';
    if(sp.type==='go') return '⬅️'; if(sp.type==='tax') return '💸'; return '';
  }
  housesText(id:number){ const h=this.state().ownership[id]?.houses||0; if(!h) return ''; return h===5 ? '🏨' : '🏠'.repeat(h); }
  statusText(){
    const s=this.state(); const p=s.players[s.current];
    if(s.phase==='roll') return p.inJail ? `${p.name} est en prison.` : `${p.name} doit lancer les dés.`;
    if(s.phase==='buy') return `${p.name} peut acheter.`;
    if(s.phase==='auction') return `Enchère en cours.`;
    if(s.phase==='endturn') return `Fin de tour pour ${p.name}.`;
    if(s.phase==='jail') return `${p.name} est en prison.`;
    return '';
  }
}
