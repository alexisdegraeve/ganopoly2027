import type { Space, GameState, Ownership, Player } from '../models/game.models';

export function rollDice(rng = Math.random): [number, number] {
  return [1 + Math.floor(rng() * 6), 1 + Math.floor(rng() * 6)];
}
export function isDouble(d: [number, number]) { return d[0] === d[1]; }

export function groupSpaces(board: Space[], group: string) {
  return board.filter(s => s.group === group && s.type === 'property');
}
export function ownsMonopoly(state: GameState, playerId: number, group: string) {
  const spaces = groupSpaces(state.board, group);
  return spaces.length > 0 && spaces.every(s => state.ownership[s.id]?.owner === playerId);
}

export function stationCount(state: GameState, playerId: number) {
  return state.board.filter(s => s.type === 'station' && state.ownership[s.id]?.owner === playerId).length;
}
export function utilityCount(state: GameState, playerId: number) {
  return state.board.filter(s => s.type === 'utility' && state.ownership[s.id]?.owner === playerId).length;
}

export function calcRent(state: GameState, space: Space, diceTotal: number): number {
  const own = state.ownership[space.id];
  if (!own || own.mortgaged) return 0;
  if (space.type === 'station') {
    const n = stationCount(state, own.owner);
    return (space.rent || [25,50,100,200])[Math.max(0, n - 1)] || 0;
  }
  if (space.type === 'utility') {
    const n = utilityCount(state, own.owner);
    return n >= 2 ? diceTotal * 10 : diceTotal * 4;
  }
  if (space.type === 'property') {
    const houses = own.houses || 0;
    const base = (space.rent || [0])[0] || 0;
    if (houses > 0) return (space.rent || [])[houses] || base;
    if (space.group && ownsMonopoly(state, own.owner, space.group)) return base * 2;
    return base;
  }
  return 0;
}

export function canBuild(state: GameState, playerId: number, spaceId: number): boolean {
  const sp = state.board[spaceId];
  const own = state.ownership[spaceId];
  if (!sp || sp.type !== 'property' || !sp.group) return false;
  if (!own || own.owner !== playerId || own.mortgaged) return false;
  if (!ownsMonopoly(state, playerId, sp.group)) return false;
  if (own.houses >= 5) return false;
  const group = groupSpaces(state.board, sp.group);
  if (group.some(s => state.ownership[s.id]?.mortgaged)) return false;
  // even building
  const minH = Math.min(...group.map(s => state.ownership[s.id]?.houses || 0));
  if ((own.houses || 0) > minH) return false;
  const player = state.players.find(p => p.id === playerId);
  if (!player || player.money < (sp.houseCost || 0)) return false;
  return true;
}

export function canSellHouse(state: GameState, playerId: number, spaceId: number): boolean {
  const sp = state.board[spaceId];
  const own = state.ownership[spaceId];
  if (!sp || sp.type !== 'property' || !sp.group) return false;
  if (!own || own.owner !== playerId) return false;
  if ((own.houses || 0) <= 0) return false;
  const group = groupSpaces(state.board, sp.group);
  const maxH = Math.max(...group.map(s => state.ownership[s.id]?.houses || 0));
  if ((own.houses || 0) < maxH) return false; // even selling
  return true;
}

export function mortgageValue(space: Space) { return space.mortgage || Math.floor((space.price || 0) / 2); }
export function unmortgageCost(space: Space) { return Math.ceil(mortgageValue(space) * 1.1); }

export function netWorth(state: GameState, player: Player): number {
  let total = player.money;
  for (const [sid, own] of Object.entries(state.ownership)) {
    if (own.owner !== player.id) continue;
    const sp = state.board[Number(sid)];
    if (!sp) continue;
    if (!own.mortgaged) total += mortgageValue(sp);
    if (own.houses > 0 && own.houses < 5) total += own.houses * Math.floor((sp.houseCost || 0) / 2);
    if (own.houses === 5) total += 5 * Math.floor((sp.houseCost || 0) / 2);
  }
  total += player.jailCards * 50;
  return total;
}
