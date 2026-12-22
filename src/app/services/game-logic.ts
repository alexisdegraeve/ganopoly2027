import boardData from '../../assets/board.json';
import chanceData from '../../assets/chance.json';
import communityData from '../../assets/community.json';
import configData from '../../assets/config.json';
import type { GameState, Player, Space, Card, Ownership, AuctionState, TradeOffer, LogEntry } from '../models/game.models';
import { rollDice, isDouble, calcRent, canBuild, canSellHouse, mortgageValue, unmortgageCost, ownsMonopoly } from './rules';

const board = boardData as Space[];
const chanceCards = chanceData as Card[];
const communityCards = communityData as Card[];
const cfg = configData as any;

function shuffle<T>(arr: T[]): T[] { const a=[...arr]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]];} return a; }
function log(state: GameState, text: string, kind: LogEntry['kind']='info'){ state.log.unshift({text,kind}); if(state.log.length>60) state.log.pop(); }
function currentPlayer(s: GameState){ return s.players[s.current]; }
function alive(s: GameState){ return s.players.filter(p=>!p.bankrupt); }

export function createGame(names: string[], tokens: string[], isAI: boolean[]): GameState {
  const players: Player[] = names.map((name,i)=>({
    id:i, name: name || `Joueur ${i+1}`, token: tokens[i] || '🐘', color: cfg.playerColors[i % cfg.playerColors.length],
    money: cfg.startMoney, position:0, jailTurns:0, inJail:false, jailCards:0, bankrupt:false, isAI: !!isAI[i]
  }));
  return {
    players, current:0, phase:'roll', dice:[1,1], doubles:0,
    board, ownership:{}, chance: shuffle(chanceCards), community: shuffle(communityCards), chanceIdx:0, communityIdx:0,
    log:[{text:'La partie commence ! Bonne chance à tous.',kind:'info'}], winner:null, auction:null, lastCard:null, turnMoved:false, canRoll:true,
    config:{ currency: cfg.currency, startMoney: cfg.startMoney, goAmount: cfg.goAmount, jailFine: cfg.jailFine, maxHouses: cfg.maxHouses }
  };
}

function ensureOwn(s: GameState, spaceId:number): Ownership { if(!s.ownership[spaceId]) s.ownership[spaceId]={owner:-1,houses:0,mortgaged:false}; return s.ownership[spaceId]; }

export function movePlayer(s: GameState, player: Player, steps: number, collectGo=true): void {
  const old = player.position;
  let next = (old + steps) % 40;
  if (next < 0) next += 40;
  if (collectGo && steps > 0 && next < old) { player.money += s.config.goAmount; log(s, `${player.name} passe par le Départ et reçoit ${s.config.goAmount}${s.config.currency}.`, 'good'); }
  player.position = next;
}

export function sendToJail(s: GameState, player: Player): void {
  player.position = 10; player.inJail = true; player.jailTurns = 0; s.doubles = 0; s.canRoll = false;
  log(s, `${player.name} va en prison !`, 'bad');
}

function drawCard(s: GameState, kind:'chance'|'community'): Card {
  if(kind==='chance'){ const c=s.chance[s.chanceIdx % s.chance.length]; s.chanceIdx++; return c; }
  const c=s.community[s.communityIdx % s.community.length]; s.communityIdx++; return c;
}

function applyCard(s: GameState, player: Player, card: Card): void {
  s.lastCard = card;
  log(s, `${player.name} pioche : ${card.text}`, 'card');
  switch(card.action){
    case 'collect': player.money += card.amount||0; break;
    case 'pay': pay(s, player, card.amount||0, null); break;
    case 'move': {
      const from = player.position; const to = card.to ?? 0;
      let steps = to - from; if(steps <= 0) steps += 40;
      // if collectGo is explicitly false don't collect; default true when moving forward past go
      const shouldCollect = card.collectGo !== false;
      movePlayer(s, player, steps, shouldCollect);
      landOn(s, player, s.board[player.position]);
      return;
    }
    case 'back': { movePlayer(s, player, -(card.steps||0), false); landOn(s, player, s.board[player.position]); return; }
    case 'gotojail': sendToJail(s, player); s.phase='endturn'; return;
    case 'jailfree': player.jailCards += 1; break;
    case 'collectFromEach': {
      for(const p of s.players){ if(p.id!==player.id && !p.bankrupt){ p.money -= (card.amount||0); player.money += (card.amount||0); } }
      break;
    }
    case 'repairs': {
      let cost=0; for(const [sid,own] of Object.entries(s.ownership)){
        if(own.owner!==player.id) continue;
        if(own.houses===5) cost += (card.perHotel||0); else cost += (own.houses||0)*(card.perHouse||0);
      }
      pay(s, player, cost, null);
      break;
    }
  }
}

export function pay(s: GameState, player: Player, amount: number, to: Player | null): void {
  if(amount <= 0) return;
  player.money -= amount;
  if(to) to.money += amount;
  // bankruptcy resolution (simple): auto-liquidate? no, we mark bankrupt if can't cover
  if(player.money < 0) {
    resolveBankruptcy(s, player, to);
  }
}

function transferAll(s: GameState, from: Player, to: Player | null){
  for(const [sid,own] of Object.entries(s.ownership)){
    if(own.owner===from.id){
      if(to){ own.owner = to.id; if(own.mortgaged){ /* keep mortgaged; new owner must pay 10% later - simplified */ } }
      else { delete s.ownership[Number(sid)]; }
    }
  }
  if(to){ to.jailCards += from.jailCards; from.jailCards = 0; to.money += Math.max(0, from.money); }
  from.money = 0;
}

function resolveBankruptcy(s: GameState, player: Player, creditor: Player | null){
  // try auto-sell houses/mortgage to cover (simple greedy)
  autoLiquidate(s, player);
  if(player.money < 0){
    log(s, `${player.name} est en faillite !`, 'bad');
    transferAll(s, player, creditor);
    player.bankrupt = true; player.inJail=false;
    checkWinner(s);
    if(s.phase !== 'gameover' && s.players[s.current]?.id === player.id){
      s.phase = 'endturn';
      s.canRoll = false;
    }
  }
}

function autoLiquidate(s: GameState, player: Player){
  // sell houses first
  let changed=true;
  while(player.money < 0 && changed){
    changed=false;
    // find any property with houses
    for(const [sid,own] of Object.entries(s.ownership)){
      if(own.owner!==player.id || own.houses<=0) continue;
      const sp=s.board[Number(sid)];
      if(canSellHouse(s, player.id, Number(sid))){
        own.houses -= 1; player.money += Math.floor((sp.houseCost||0)/2); log(s, `${player.name} vend une maison sur ${sp.name}.`, 'info'); changed=true; break;
      }
    }
  }
  // mortgage
  if(player.money < 0){
    for(const [sid,own] of Object.entries(s.ownership)){
      if(player.money>=0) break;
      if(own.owner===player.id && !own.mortgaged && own.houses===0){
        own.mortgaged=true; player.money += mortgageValue(s.board[Number(sid)]); log(s, `${player.name} hypothèque ${s.board[Number(sid)].name}.`, 'info');
      }
    }
  }
}

function checkWinner(s: GameState){
  const aliveP = alive(s);
  if(aliveP.length === 1){ s.winner = aliveP[0].id; s.phase='gameover'; log(s, `${aliveP[0].name} remporte la partie !`, 'good'); }
}

export function canBuy(s: GameState, player: Player, space: Space): boolean {
  if(!['property','station','utility'].includes(space.type)) return false;
  if(s.ownership[space.id]) return false;
  return player.money >= (space.price||0);
}

function landOn(s: GameState, player: Player, space: Space): void {
  if(player.bankrupt) return;
  switch(space.type){
    case 'tax':
      log(s, `${player.name} paie ${space.amount}${s.config.currency} de taxes.`, 'bad');
      pay(s, player, space.amount||0, null); s.phase='endturn'; break;
    case 'gotojail':
      sendToJail(s, player); s.phase='endturn'; break;
    case 'chance': { const before=player.position; const c=drawCard(s,'chance'); applyCard(s, player, c); if(player.position===before && !player.inJail && s.phase!=='gameover') s.phase='endturn'; break; }
    case 'community': { const before=player.position; const c=drawCard(s,'community'); applyCard(s, player, c); if(player.position===before && !player.inJail && s.phase!=='gameover') s.phase='endturn'; break; }
    case 'property': case 'station': case 'utility': {
      const own = s.ownership[space.id];
      if(!own){
        if(player.money >= (space.price||0)) { s.phase='buy'; }
        else { startAuction(s, space.id); }
      } else if(own.owner !== player.id && !own.mortgaged){
        const rent = calcRent(s, space, s.dice[0]+s.dice[1]);
        const owner = s.players.find(p=>p.id===own.owner)!;
        log(s, `${player.name} paie ${rent}${s.config.currency} de loyer à ${owner.name}.`, 'bad');
        pay(s, player, rent, owner);
        s.phase = player.inJail ? 'endturn' : (s.phase==='gameover'?'gameover':'endturn');
      } else {
        s.phase='endturn';
      }
      break;
    }
    default: s.phase='endturn';
  }
  // if player went bankrupt mid-landing, phase may be gameover
  if(s.phase==='buy' && player.isAI){ /* handled by ai */ }
}

function pendingBuy(s: GameState, player: Player): boolean {
  const sp = s.board[player.position];
  return ['property','station','utility'].includes(sp.type) && !s.ownership[sp.id];
}

export function roll(s: GameState): void {
  const p = currentPlayer(s);
  if(s.phase !== 'roll' && s.phase !== 'jail') return;
  const dice = rollDice();
  s.dice = dice; s.lastCard = null;
  const dbl = isDouble(dice);
  log(s, `${p.name} lance les dés : ${dice[0]} + ${dice[1]} = ${dice[0]+dice[1]}${dbl ? ' (double !)' : ''}.`);

  if(p.inJail){
    if(dbl){ p.inJail=false; p.jailTurns=0; log(s, `${p.name} sort de prison avec un double !`, 'good'); }
    else {
      p.jailTurns += 1;
      if(p.jailTurns >= 3){ p.money -= s.config.jailFine; log(s, `${p.name} paie ${s.config.jailFine}${s.config.currency} et sort de prison.`, 'info'); p.inJail=false; p.jailTurns=0; if(p.money<0) resolveBankruptcy(s,p,null); if(p.bankrupt || s.winner !== null) return; }
      else { log(s, `${p.name} reste en prison (${p.jailTurns}/3).`, 'info'); s.phase='endturn'; s.canRoll=false; return; }
    }
  }

  if(dbl){ s.doubles += 1; } else { s.doubles = 0; }
  if(s.doubles >= 3){ log(s, `${p.name} fait 3 doubles et va en prison !`, 'bad'); sendToJail(s,p); s.phase='endturn'; return; }

  s.turnMoved = true;
  movePlayer(s, p, dice[0]+dice[1], true);
  const space = s.board[p.position];
  log(s, `${p.name} arrive sur ${space.name}.`);
  s.canRoll = dbl && !p.inJail;
  s.phase = 'endturn'; // default, landOn may override
  landOn(s, p, space);
  if(s.phase==='endturn' && s.canRoll && !p.inJail && !p.bankrupt) s.phase='roll';
}

export function buy(s: GameState): void {
  const p=currentPlayer(s); const sp=s.board[p.position];
  if(s.phase!=='buy' || !canBuy(s,p,sp)) return;
  p.money -= sp.price||0;
  s.ownership[sp.id] = { owner: p.id, houses:0, mortgaged:false };
  log(s, `${p.name} achète ${sp.name} pour ${sp.price}${s.config.currency}.`, 'good');
  s.phase = s.canRoll ? 'roll' : 'endturn';
}

export function declineBuy(s: GameState): void {
  if(s.phase!=='buy') return;
  startAuction(s, s.board[currentPlayer(s).position].id);
}

export function startAuction(s: GameState, spaceId: number): void {
  const active = alive(s).map(p=>p.id);
  s.auction = { spaceId, bids:{}, active, current: active[0] ?? 0, highest:0, highestBidder:null };
  s.phase='auction';
  log(s, `Enchère lancée pour ${s.board[spaceId].name} !`, 'info');
}

export function bid(s: GameState, playerId: number, amount: number): void {
  const a=s.auction; if(!a || s.phase!=='auction') return;
  const p=s.players.find(x=>x.id===playerId); if(!p) return;
  if(amount > p.money || amount <= a.highest) return;
  a.bids[playerId]=amount; a.highest=amount; a.highestBidder=playerId;
  advanceAuction(s);
}
export function passBid(s: GameState, playerId: number): void {
  const a=s.auction; if(!a) return;
  a.active = a.active.filter(id=>id!==playerId);
  if(a.active.length === 0 || (a.active.length===1 && a.highestBidder===a.active[0])){
    endAuction(s); return;
  }
  advanceAuction(s);
}
function advanceAuction(s: GameState){
  const a=s.auction; if(!a) return;
  if(a.active.length===0){ endAuction(s); return; }
  if(a.active.length===1 && a.highestBidder===a.active[0]){ endAuction(s); return; }
  const idx = a.active.indexOf(a.current);
  a.current = a.active[(idx+1) % a.active.length];
}
function endAuction(s: GameState){
  const a=s.auction; if(!a) return;
  if(a.highestBidder!==null){
    const winner=s.players.find(p=>p.id===a.highestBidder)!;
    winner.money -= a.highest;
    s.ownership[a.spaceId] = { owner: winner.id, houses:0, mortgaged:false };
    log(s, `${winner.name} remporte ${s.board[a.spaceId].name} pour ${a.highest}${s.config.currency}.`, 'good');
  } else {
    log(s, `Aucun acheteur pour ${s.board[a.spaceId].name}.`, 'info');
  }
  s.auction=null;
  const p=currentPlayer(s);
  s.phase = s.canRoll && !p.inJail && !p.bankrupt ? 'roll' : 'endturn';
  if(p.bankrupt) endTurn(s);
}

export function buildHouse(s: GameState, spaceId: number): void {
  const p=currentPlayer(s);
  if(!canBuild(s, p.id, spaceId)) return;
  const sp=s.board[spaceId]; const own=s.ownership[spaceId];
  p.money -= sp.houseCost||0; own.houses = (own.houses||0)+1;
  log(s, `${p.name} construit sur ${sp.name} (${own.houses===5?'hôtel':own.houses+' maison(s)'}).`, 'good');
}
export function sellHouse(s: GameState, spaceId: number): void {
  const p=currentPlayer(s);
  if(!canSellHouse(s, p.id, spaceId)) return;
  const sp=s.board[spaceId]; const own=s.ownership[spaceId];
  own.houses -= 1; p.money += Math.floor((sp.houseCost||0)/2);
  log(s, `${p.name} vend une maison sur ${sp.name}.`, 'info');
}
export function mortgage(s: GameState, spaceId: number): void {
  const p=currentPlayer(s); const own=s.ownership[spaceId]; const sp=s.board[spaceId];
  if(!own || own.owner!==p.id || own.mortgaged || own.houses>0) return;
  // also ensure no houses in group
  if(sp.group && s.board.some(x=>x.group===sp.group && (s.ownership[x.id]?.houses||0)>0)) return;
  own.mortgaged=true; p.money += mortgageValue(sp);
  log(s, `${p.name} hypothèque ${sp.name} pour ${mortgageValue(sp)}${s.config.currency}.`);
}
export function unmortgage(s: GameState, spaceId: number): void {
  const p=currentPlayer(s); const own=s.ownership[spaceId]; const sp=s.board[spaceId];
  if(!own || own.owner!==p.id || !own.mortgaged) return;
  const cost=unmortgageCost(sp); if(p.money < cost) return;
  p.money -= cost; own.mortgaged=false;
  log(s, `${p.name} lève l'hypothèque de ${sp.name} pour ${cost}${s.config.currency}.`);
}

export function payJailFine(s: GameState): void {
  const p=currentPlayer(s);
  if(!p.inJail || p.money < s.config.jailFine) return;
  p.money -= s.config.jailFine; p.inJail=false; p.jailTurns=0; s.phase='roll';
  log(s, `${p.name} paie ${s.config.jailFine}${s.config.currency} pour sortir de prison.`);
}
export function useJailCard(s: GameState): void {
  const p=currentPlayer(s);
  if(!p.inJail || p.jailCards<=0) return;
  p.jailCards -= 1; p.inJail=false; p.jailTurns=0; s.phase='roll';
  log(s, `${p.name} utilise une carte "Sortie de prison".`);
}

export function endTurn(s: GameState): void {
  if(s.phase!=='endturn' && s.phase!=='roll') return;
  const p=currentPlayer(s);
  // if canRoll because of double, don't end
  if(s.canRoll && !p.inJail && s.phase==='roll') return;
  s.doubles = 0; s.canRoll = true; s.turnMoved=false; s.lastCard=null;
  // next non-bankrupt
  let next = (s.current + 1) % s.players.length;
  let guard=0;
  while(s.players[next].bankrupt && guard < 10){ next=(next+1)%s.players.length; guard++; }
  s.current = next;
  const np = currentPlayer(s);
  if(np.inJail){ s.phase='jail'; s.canRoll=true; } else { s.phase='roll'; }
  log(s, `Au tour de ${np.name}.`);
}

export function declareBankruptcy(s: GameState): void {
  const p=currentPlayer(s); p.money = -1; resolveBankruptcy(s,p,null);
  if(s.phase!=='gameover') endTurn(s);
}

// --- Trade (simple accept/reject via direct apply) ---
export function proposeTrade(s: GameState, offer: TradeOffer): boolean {
  const from=s.players.find(p=>p.id===offer.from); const to=s.players.find(p=>p.id===offer.to);
  if(!from||!to||from.bankrupt||to.bankrupt) return false;
  if(from.money < offer.moneyFrom || to.money < offer.moneyTo) return false;
  // validate ownership
  for(const id of offer.propsFrom){ const o=s.ownership[id]; if(!o||o.owner!==from.id||o.houses>0) return false; }
  for(const id of offer.propsTo){ const o=s.ownership[id]; if(!o||o.owner!==to.id||o.houses>0) return false; }
  if((from.jailCards||0) < (offer.jailCardsFrom||0)) return false;
  if((to.jailCards||0) < (offer.jailCardsTo||0)) return false;
  // apply
  from.money -= offer.moneyFrom; to.money += offer.moneyFrom;
  to.money -= offer.moneyTo; from.money += offer.moneyTo;
  for(const id of offer.propsFrom){ s.ownership[id].owner = to.id; }
  for(const id of offer.propsTo){ s.ownership[id].owner = from.id; }
  from.jailCards -= (offer.jailCardsFrom||0); to.jailCards += (offer.jailCardsFrom||0);
  to.jailCards -= (offer.jailCardsTo||0); from.jailCards += (offer.jailCardsTo||0);
  log(s, `Échange conclu entre ${from.name} et ${to.name}.`, 'good');
  return true;
}

// --- Simple AI ---
export function aiStep(s: GameState): void {
  if(s.phase==='gameover') return;
  // auction can involve any player
  if(s.phase==='auction'){
    const a=s.auction!; const bidder=s.players.find(p=>p.id===a.current);
    if(!bidder || !bidder.isAI) return;
    const sp=s.board[a.spaceId];
    const max = Math.max(0, bidder.money - 100);
    const target = Math.floor((sp.price||0) * 0.85);
    const nextBid = a.highest + 10;
    if(nextBid <= max && nextBid <= target) bid(s, bidder.id, nextBid);
    else passBid(s, bidder.id);
    return;
  }
  const p=currentPlayer(s);
  if(!p.isAI || p.bankrupt) return;
  if(s.phase==='jail'){
    if(p.jailCards>0) { useJailCard(s); return; }
    if(p.money > s.config.jailFine + 100) { payJailFine(s); return; }
    roll(s); return;
  }
  if(s.phase==='roll'){ roll(s); return; }
  if(s.phase==='buy'){
    const sp=s.board[p.position];
    if(p.money - (sp.price||0) >= 80) buy(s); else declineBuy(s);
    return;
  }
  if(s.phase==='endturn'){
    for(let i=0;i<40;i++){
      const sp=s.board[i];
      if(sp.type==='property' && canBuild(s,p.id,i) && p.money - (sp.houseCost||0) > 120){ buildHouse(s,i); break; }
    }
    for(const [sid,own] of Object.entries(s.ownership)){
      if(own.owner===p.id && own.mortgaged){
        const cost=unmortgageCost(s.board[Number(sid)]);
        if(p.money - cost > 150) { unmortgage(s, Number(sid)); }
      }
    }
    endTurn(s);
  }
}
