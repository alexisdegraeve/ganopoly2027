import { Injectable } from '@angular/core';
import boardData from '../../assets/board.json';
import chanceData from '../../assets/chance.json';
import communityData from '../../assets/community.json';
import type { Tile, Card } from '../models/game.models';

@Injectable({ providedIn: 'root' })
export class BoardDataService {
  readonly board = boardData as Tile[];
  readonly chance = chanceData as Card[];
  readonly community = communityData as Card[];
}
