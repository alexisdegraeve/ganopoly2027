import { Component, signal, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GameEngineService } from '../../services/game-engine.service';
import { BoardComponent } from '../../components/board/board.component';
import { PlayerHudComponent } from '../../components/player-hud/player-hud.component';
import { ModalsComponent } from '../../components/modals/modals.component';
import type { Tile } from '../../models/game.models';

@Component({
  selector: 'app-game-page',
  standalone: true,
  imports: [CommonModule, FormsModule, BoardComponent, PlayerHudComponent, ModalsComponent],
  templateUrl: './game.page.html',
  styleUrl: './game.page.css'
})
export class GamePageComponent {
  mode = signal<'local'|'ai'>('local');
  count = signal(2);
  names = signal(['Joueur 1','Joueur 2','Joueur 3','Joueur 4']);
  chosen = signal([0,1,2,3]);
  tokens = ['🐘','🪷','🧇','🚋','🍟','👑'];
  tokenNames = ['Ganesh','Fleur de lotus','Gaufre','Tramway','Frite','Couronne'];
  selectedSpace = signal<Tile | null>(null);
  hoveredSpace = signal<Tile | null>(null);
  displayedSpace() { return this.hoveredSpace() || this.selectedSpace(); }
  private aiTimer: any = null;

  constructor(public engine: GameEngineService) {
    effect(() => {
      const s = this.engine.state();
      if (s) this.scheduleAI();
    });
  }

  slots() {
    const n = this.count();
    return Array.from({length:n}, (_,i) => ({
      i, name: this.names()[i], token: this.tokens[this.chosen()[i]],
      isAI: this.mode() === 'ai' ? i > 0 : false,
      label: this.mode() === 'ai' ? (i===0 ? 'Humain' : `IA ${i}`) : `Joueur ${i+1}`
    }));
  }

  setMode(m:'local'|'ai'){ this.mode.set(m); }
  setCount(v:number){ this.count.set(+v); }
  setName(i:number, v:string){ const a=[...this.names()]; a[i]=v; this.names.set(a); }
  pickToken(slot:number, tokenIdx:number){
    const a=[...this.chosen()]; const other=a.findIndex((t,idx)=>t===tokenIdx && idx!==slot);
    if(other!==-1) a[other]=a[slot]; a[slot]=tokenIdx; this.chosen.set(a);
  }

  start() {
    const s = this.slots();
    this.engine.start(s.map(x=>x.name||x.label), s.map(x=>x.token), s.map(x=>x.isAI));
    this.scheduleAI();
  }

  scheduleAI() {
    if (this.aiTimer) { clearTimeout(this.aiTimer); this.aiTimer = null; }
    const s = this.engine.state();
    if (!s || s.phase === 'gameover') return;
    const p = s.players[s.current];
    if (!p) return;
    if (p.bankrupt) { this.engine.endTurn(); return; }
    const auctionAI = s.phase === 'auction' && !!s.auction && !!s.players.find(pl=>pl.id===s.auction!.current)?.isAI;
    if (!p.isAI && !auctionAI) return;
    this.aiTimer = setTimeout(() => { this.engine.aiStep(); }, 750);
  }

  onAction() { this.scheduleAI(); }
  selectSpace(t: Tile) { this.selectedSpace.set(t); }
  onHover(t: Tile | null) { this.hoveredSpace.set(t); }

  goHome() { if(this.aiTimer) clearTimeout(this.aiTimer); this.engine.reset(); this.selectedSpace.set(null); }
  replay() {
    const s = this.engine.state(); if(!s) return;
    this.engine.start(s.players.map(p=>p.name), s.players.map(p=>p.token), s.players.map(p=>p.isAI));
  }

  winner() { const s=this.engine.state(); return s?.winner!=null ? s.players.find(p=>p.id===s!.winner) : null; }
}
