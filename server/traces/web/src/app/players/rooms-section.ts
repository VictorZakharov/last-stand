import { Component, input } from '@angular/core';
import { Card } from './players-logic';
import { RoomsRow } from './rooms-logic';
import { StatCard } from '../shared/stat-card';

/** Co-op rooms (each counted by the game that decides it: the room's host, a portal group's leader): how rooms were
 *  opened, what our fight server answered, whose game fought the runs and each switch, with the days as a table. */
@Component({
  selector: 'app-rooms-section',
  imports: [StatCard],
  template: `
    <h2>Co-op rooms</h2>
    <section class="cards">
      @for (c of cards(); track c.label) {
        <app-stat-card [label]="c.label" [note]="c.note">{{ c.value }}</app-stat-card>
      }
    </section>
    <details>
      <summary>Show the rooms as a table</summary>
      <table>
        <thead>
          <tr>
            <th>Day (UTC)</th><th class="num">Opened</th><th class="num">Asked</th><th class="num">Taken</th>
            <th class="num">Self-hosted</th><th class="num">Couldn't take</th><th class="num">Runs on server</th>
            <th class="num">Runs self</th><th class="num">Switched</th><th class="num">Left</th>
            <th class="num">Taken again</th><th class="num">Handed on</th>
          </tr>
        </thead>
        <tbody>
          @for (r of rows(); track r.day) {
            <tr>
              <td class="code">{{ r.day }}</td>
              <td class="num">{{ r.opened }}</td>
              <td class="num">{{ r.asked }}</td>
              <td class="num">{{ r.taken }}</td>
              <td class="num">{{ r.selfHosted }}</td>
              <td class="num">{{ r.refused }}</td>
              <td class="num">{{ r.runsServer }}</td>
              <td class="num">{{ r.runsSelf }}</td>
              <td class="num">{{ r.switched }}</td>
              <td class="num">{{ r.left }}</td>
              <td class="num">{{ r.retaken }}</td>
              <td class="num">{{ r.handedOn }}</td>
            </tr>
          }
        </tbody>
      </table>
    </details>
  `,
  styles: `
    h2 { font-size: 15px; margin: 18px 0 8px; }
    summary { cursor: pointer; color: var(--accent); margin: 10px 0 8px; }
    details { overflow-x: auto; }
  `,
})
export class RoomsSection {
  readonly cards = input.required<Card[]>();
  readonly rows = input.required<RoomsRow[]>();
}
