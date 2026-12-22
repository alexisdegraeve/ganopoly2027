import { Component } from '@angular/core';
import { GamePageComponent } from './pages/game/game.page';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [GamePageComponent],
  template: '<app-game-page />',
})
export class AppComponent {}
