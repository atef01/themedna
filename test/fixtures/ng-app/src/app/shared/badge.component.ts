import { Component, input } from '@angular/core';

@Component({
  selector: 'app-badge',
  template: '<span><ng-content></ng-content></span>',
})
export class BadgeComponent {
  tone = input<string>('info');
}