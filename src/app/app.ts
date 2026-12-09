import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ProgressBar } from './layout/progress-bar';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ProgressBar],
  template: '<app-progress-bar /><router-outlet />',
})
export class App {}
