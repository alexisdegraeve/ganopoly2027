import { Component, input, output, signal, effect, ElementRef, viewChild } from '@angular/core';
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
export class BoardComponent {
  state = input.required<GameState>();
  selected = input<Tile | null>(null);
  selectSpace = output<Tile>();
  hoverSpace = output<Tile | null>();
  viewport = viewChild<ElementRef<HTMLDivElement>>('viewport');
  overview = signal(false);
  private lastPos = -1;

  constructor() {
    effect(() => {
      const s = this.state();
      const p = s.players[s.current];
      if (!p) return;
      const pos = p.position;
      if (pos !== this.lastPos) {
        this.lastPos = pos;
        // scroll after render
        setTimeout(() => this.centerOn(pos), 60);
      }
    });
  }

  centerOn(pos: number) {
    if (this.overview()) return;
    const vp = this.viewport()?.nativeElement;
    if (!vp) return;
    const el = vp.querySelector(`[data-tile="${pos}"]`) as HTMLElement | null;
    if (!el) return;
    const vr = vp.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    const left = vp.scrollLeft + (er.left - vr.left) - (vr.width / 2) + (er.width / 2);
    const top = vp.scrollTop + (er.top - vr.top) - (vr.height / 2) + (er.height / 2);
    vp.scrollTo({ left: Math.max(0, left), top: Math.max(0, top), behavior: 'smooth' });
  }

  toggleOverview() {
    const next = !this.overview();
    this.overview.set(next);
    if (!next) setTimeout(() => this.centerOn(this.state().players[this.state().current].position), 50);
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
