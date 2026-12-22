import { Component, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import type { GameState, Tile } from '../../models/game.models';
import { GameEngineService } from '../../services/game-engine.service';
import { canBuild, canSellHouse, mortgageValue, unmortgageCost } from '../../services/rules';

@Component({
  selector: 'app-modals',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './modals.component.html',
  styleUrl: './modals.component.css'
})
export class ModalsComponent {
  state = input.required<GameState>();
  selected = input<Tile | null>(null);
  action = output<void>();
  showTrade = signal(false);
  tradeTo = signal(1);
  tradeMoneyFrom = signal(0);
  tradeMoneyTo = signal(0);
  tradePropFrom = signal<number|null>(null);
  tradePropTo = signal<number|null>(null);
  bidAmount = signal(10);

  constructor(public engine: GameEngineService) {}

  s() { return this.state(); }
  cur() { return this.s().players[this.s().current]; }
  myTurn() { const c=this.cur(); return !c.isAI && this.s().phase!=='gameover'; }
  currentSpace() { return this.s().board[this.cur().position]; }
  canBuyNow() { const sp=this.currentSpace(); return this.s().phase==='buy' && !this.cur().isAI && this.cur().money >= (sp.price||0); }

  do(fn:()=>void){ fn(); this.action.emit(); }
  roll(){ this.do(()=>this.engine.roll()); }
  buy(){ this.do(()=>this.engine.buy()); }
  decline(){ this.do(()=>this.engine.declineBuy()); }
  endTurn(){ this.do(()=>this.engine.endTurn()); }
  payJail(){ this.do(()=>this.engine.payJailFine()); }
  useCard(){ this.do(()=>this.engine.useJailCard()); }
  bankrupt(){ this.do(()=>this.engine.declareBankruptcy()); }

  // auction
  auction(){ return this.s().auction; }
  auctionSpace(){ const a=this.auction(); return a? this.s().board[a.spaceId] : null; }
  auctionIsMine(){ const a=this.auction(); if(!a) return false; const p=this.s().players.find(x=>x.id===a.current); return !!p && !p.isAI; }
  auctionBidder(){ const a=this.auction(); return a? this.s().players.find(x=>x.id===a.current): null; }
  doBid(){ const a=this.auction(); if(!a) return; const amt=Math.max(this.bidAmount(), a.highest+10); this.bidAmount.set(amt); this.do(()=>this.engine.bid(a.current, amt)); }
  doPass(){ const a=this.auction(); if(!a) return; this.do(()=>this.engine.passBid(a.current)); }
  syncBid(){ const a=this.auction(); if(a) this.bidAmount.set(a.highest+10); }

  // property
  ownerName(id:number){ const o=this.s().ownership[id]; if(!o) return 'À vendre'; return this.s().players.find(p=>p.id===o.owner)?.name || '?'; }
  ownerOf(id:number){ return this.s().ownership[id]; }
  canBuild(id:number){ return canBuild(this.s() as any, this.cur().id, id); }
  canSell(id:number){ return canSellHouse(this.s() as any, this.cur().id, id); }
  canMortgage(sp:Tile){ const o=this.s().ownership[sp.id]; return !!o && o.owner===this.cur().id && !o.mortgaged && o.houses===0 && !this.s().board.some(x=>x.group===sp.group && (this.s().ownership[x.id]?.houses||0)>0); }
  canUnmortgage(sp:Tile){ const o=this.s().ownership[sp.id]; return !!o && o.owner===this.cur().id && o.mortgaged && this.cur().money >= unmortgageCost(sp as any); }
  mortVal(sp:Tile){ return mortgageValue(sp as any); }
  unmortCost(sp:Tile){ return unmortgageCost(sp as any); }
  build(id:number){ this.do(()=>this.engine.buildHouse(id)); }
  sell(id:number){ this.do(()=>this.engine.sellHouse(id)); }
  mort(id:number){ this.do(()=>this.engine.mortgage(id)); }
  unmort(id:number){ this.do(()=>this.engine.unmortgage(id)); }

  tradableProps(pid:number){ return this.s().board.filter(sp=>['property','station','utility'].includes(sp.type) && this.s().ownership[sp.id]?.owner===pid && (this.s().ownership[sp.id]?.houses||0)===0); }
  others(){ return this.s().players.filter(p=>p.id!==this.cur().id && !p.bankrupt); }
  doTrade(){
    const from=this.cur().id; const to=this.tradeTo();
    this.do(()=>this.engine.proposeTrade({from,to,moneyFrom:this.tradeMoneyFrom()||0,moneyTo:this.tradeMoneyTo()||0,propsFrom:this.tradePropFrom()!=null?[this.tradePropFrom()!]:[],propsTo:this.tradePropTo()!=null?[this.tradePropTo()!]:[]}));
    this.showTrade.set(false);
  }
  groupColor(g?: string) { const map:any={brown:'var(--brown)',lightblue:'var(--lightblue)',pink:'var(--pink)',orange:'var(--orange)',red:'var(--red)',yellow:'var(--yellow)',green:'var(--green)',darkblue:'var(--darkblue)'}; return g?map[g]||'#ccc':'#999'; }
}
