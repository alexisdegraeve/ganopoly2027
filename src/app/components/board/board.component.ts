import { Component, input, output, signal } from '@angular/core';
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
  zoom = signal(1);
  zoomIn(){ this.zoom.set(Math.min(1.8, +(this.zoom()+0.1).toFixed(2))); }
  zoomOut(){ this.zoom.set(Math.max(0.6, +(this.zoom()-0.1).toFixed(2))); }
  resetZoom(){ this.zoom.set(1); }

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
