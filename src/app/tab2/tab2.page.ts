import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonList, IonItem,
  IonLabel, IonBadge, IonRange, IonCard, IonCardHeader, IonCardTitle,
  IonCardContent, IonNote,
} from '@ionic/angular/standalone';
import { Subscription, combineLatest } from 'rxjs';
import { ParkingSimulationService } from '../services/parking-simulation.service';
import { MELUN_PARKING_SEGMENTS } from '../data/melun-parking.data';
import { StreetSegment, AvailabilityResult, AvailabilityLevel } from '../models/parking.model';

@Component({
  selector: 'app-tab2',
  templateUrl: 'tab2.page.html',
  styleUrls: ['tab2.page.scss'],
  imports: [
    CommonModule, FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent, IonList, IonItem,
    IonLabel, IonBadge, IonRange, IonCard, IonCardHeader, IonCardTitle,
    IonCardContent, IonNote,
  ],
})
export class Tab2Page implements OnInit, OnDestroy {
  currentHour = 0;
  streets: { segment: StreetSegment; availability: AvailabilityResult }[] = [];
  summary = { available: 0, moderate: 0, saturated: 0 };
  private subscription!: Subscription;

  constructor(private parkingService: ParkingSimulationService) {}

  ngOnInit(): void {
    this.subscription = combineLatest([
      this.parkingService.hourOverride,
      this.parkingService.useRealTime,
    ]).subscribe(() => {
      this.refresh();
    });
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  onHourChange(event: any): void {
    const hour = event.detail.value;
    this.parkingService.setUseRealTime(false);
    this.parkingService.setHourOverride(hour);
  }

  private refresh(): void {
    this.currentHour = this.parkingService.getCurrentHour();
    this.streets = this.parkingService.getAllAvailabilities();
    this.summary = {
      available: this.streets.filter(s => s.availability.level === AvailabilityLevel.AVAILABLE).length,
      moderate: this.streets.filter(s => s.availability.level === AvailabilityLevel.MODERATE).length,
      saturated: this.streets.filter(s => s.availability.level === AvailabilityLevel.SATURATED).length,
    };
  }

  pinFormatter(value: number): string {
    return `${value}h`;
  }

  getLevelLabel(level: AvailabilityLevel): string {
    switch (level) {
      case AvailabilityLevel.AVAILABLE: return 'Disponible';
      case AvailabilityLevel.MODERATE: return 'Modéré';
      case AvailabilityLevel.SATURATED: return 'Saturé';
    }
  }
}
