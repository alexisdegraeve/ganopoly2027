import { Component, input } from '@angular/core';

@Component({
  selector: 'app-dice',
  standalone: true,
  templateUrl: './dice.component.html',
  styleUrl: './dice.component.css'
})
export class DiceComponent {
  dice = input<[number,number]>([1,1]);
  faces = ['','⚀','⚁','⚂','⚃','⚄','⚅'];
  face(n:number){ return this.faces[n] || String(n); }
}
