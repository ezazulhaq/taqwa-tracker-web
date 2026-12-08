import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RakatDetailComponent } from './rakat-detail/rakat-detail.component';
import { Rakats } from './rakat.model';
import { rakats } from './rakat.contant';
import { TitleCasePipe } from '@angular/common';

@Component({
  selector: 'app-rakat',
  imports: [
    TitleCasePipe,
    RakatDetailComponent
  ],
  templateUrl: './rakat.component.html',
  styleUrl: './rakat.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'closeRakatsPopUp()'
  }
})
export class RakatComponent {

  name = input.required<string>();
  resetName = output<string>();

  getRakat = computed(() => {
    return rakats.find((rakat: Rakats) => rakat.name === this.name());
  });

  closeRakatsPopUp(): void {
    this.resetName.emit('');
  }

}
