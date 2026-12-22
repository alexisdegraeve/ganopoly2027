export type TileType = 'go'|'property'|'station'|'utility'|'chance'|'community'|'tax'|'jail'|'free'|'gotojail';
export interface Tile {
  id: number; name: string; type: TileType;
  group?: string; price?: number; rent?: number[]; houseCost?: number; mortgage?: number; amount?: number;
}
export type Space = Tile; // compat

export interface Card { id: string; title: string; text: string; action: string; amount?: number; to?: number; collectGo?: boolean; perHouse?: number; perHotel?: number; steps?: number; }
export interface Player {
  id: number; name: string; token: string; color: string;
  money: number; position: number; jailTurns: number; inJail: boolean;
  jailCards: number; bankrupt: boolean; isAI: boolean;
}
export interface Ownership { owner: number; houses: number; mortgaged: boolean; }
export type Phase = 'setup'|'roll'|'buy'|'auction'|'jail'|'endturn'|'gameover';
export interface AuctionState { spaceId: number; bids: Record<number, number>; active: number[]; current: number; highest: number; highestBidder: number | null; }
export interface TradeOffer { from: number; to: number; moneyFrom: number; moneyTo: number; propsFrom: number[]; propsTo: number[]; jailCardsFrom?: number; jailCardsTo?: number; }
export interface LogEntry { text: string; kind?: 'info'|'good'|'bad'|'card'; }
export interface GameState {
  players: Player[]; current: number; phase: Phase; dice: [number,number]; doubles: number;
  board: Tile[]; ownership: Record<number, Ownership>; chance: Card[]; community: Card[]; chanceIdx: number; communityIdx: number;
  log: LogEntry[]; winner: number | null; auction: AuctionState | null; lastCard: Card | null; turnMoved: boolean; canRoll: boolean;
  config: { currency: string; startMoney: number; goAmount: number; jailFine: number; maxHouses: number; };
}
