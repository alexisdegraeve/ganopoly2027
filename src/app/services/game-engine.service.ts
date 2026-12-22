import { Injectable, signal, computed } from '@angular/core';
import type { GameState, TradeOffer } from '../models/game.models';
import * as G from './game-logic';

@Injectable({ providedIn: 'root' })
export class GameEngineService {
  readonly state = signal<GameState | null>(null);
  readonly current = computed(() => { const s = this.state(); return s ? s.players[s.current] : null; });

  private update(fn: (s: GameState) => void) {
    this.state.update(s => {
      if (!s) return s;
      const n = structuredClone(s) as GameState;
      fn(n);
      return n;
    });
  }

  start(names: string[], tokens: string[], isAI: boolean[]) {
    this.state.set(G.createGame(names, tokens, isAI));
  }
  roll() { this.update(s => G.roll(s)); }
  buy() { this.update(s => G.buy(s)); }
  declineBuy() { this.update(s => G.declineBuy(s)); }
  endTurn() { this.update(s => G.endTurn(s)); }
  buildHouse(id: number) { this.update(s => G.buildHouse(s, id)); }
  sellHouse(id: number) { this.update(s => G.sellHouse(s, id)); }
  mortgage(id: number) { this.update(s => G.mortgage(s, id)); }
  unmortgage(id: number) { this.update(s => G.unmortgage(s, id)); }
  payJailFine() { this.update(s => G.payJailFine(s)); }
  useJailCard() { this.update(s => G.useJailCard(s)); }
  bid(playerId: number, amount: number) { this.update(s => G.bid(s, playerId, amount)); }
  passBid(playerId: number) { this.update(s => G.passBid(s, playerId)); }
  declareBankruptcy() { this.update(s => G.declareBankruptcy(s)); }
  proposeTrade(offer: TradeOffer) { this.update(s => { G.proposeTrade(s, offer); }); }
  aiStep() { this.update(s => G.aiStep(s)); }
  reset() { this.state.set(null); }
}
