import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonList, IonItem,
  IonToggle, IonRange, IonCard, IonCardHeader, IonCardTitle,
  IonCardContent, IonNote,
} from '@ionic/angular/standalone';
import { Subscription } from 'rxjs';
import { ParkingSimulationService } from '../services/parking-simulation.service';

@Component({
  selector: 'app-tab3',
  templateUrl: 'tab3.page.html',
  styleUrls: ['tab3.page.scss'],
  imports: [
    FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent, IonList, IonItem,
    IonToggle, IonRange, IonCard, IonCardHeader, IonCardTitle,
    IonCardContent, IonNote,
  ],
})
export class Tab3Page implements OnInit, OnDestroy {
  useRealTime = true;
  manualHour = 8;
  private subscription!: Subscription;

  constructor(private parkingService: ParkingSimulationService) {}

  ngOnInit(): void {
    this.subscription = this.parkingService.useRealTime.subscribe(val => {
      this.useRealTime = val;
    });
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  onToggleRealTime(event: any): void {
    const checked = event.detail.checked;
    this.parkingService.setUseRealTime(checked);
    if (!checked) {
      this.parkingService.setHourOverride(this.manualHour);
    }
  }

  onManualHourChange(event: any): void {
    this.manualHour = event.detail.value;
    this.parkingService.setHourOverride(this.manualHour);
  }

  pinFormatter(value: number): string {
    return `${value}h`;
  }
}
