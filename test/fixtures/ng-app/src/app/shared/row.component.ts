import { Component, Input } from '@angular/core';

@Component({
  selector: '[app-table-four-campaign-row]',
  template: '<ng-content></ng-content>',
})
export class RowComponent {
  @Input({ required: true }) campaign!: string;
}