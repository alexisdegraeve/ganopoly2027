import { Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import type { GameState } from '../../models/game.models';

@Component({
  selector: 'app-player-hud',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './player-hud.component.html',
  styleUrl: './player-hud.component.css'
})
export class PlayerHudComponent {
  state = input.required<GameState>();
  propsCount(playerId:number){ return this.state().board.filter(sp=>['property','station','utility'].includes(sp.type) && this.state().ownership[sp.id]?.owner===playerId).length; }
}
