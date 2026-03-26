import { Component, OnDestroy } from '@angular/core';
import { IonHeader, IonToolbar, IonTitle, IonContent, ViewDidEnter } from '@ionic/angular/standalone';
import { Map, NavigationControl, Marker, Popup, GeoJSONSource } from 'maplibre-gl';
import { Subscription, combineLatest } from 'rxjs';
import { ParkingSimulationService } from '../services/parking-simulation.service';
import { MELUN_PARKING_SEGMENTS } from '../data/melun-parking.data';
import { MELUN_SCHOOLS } from '../data/melun-schools.data';
import { AvailabilityLevel } from '../models/parking.model';

@Component({
  selector: 'app-tab1',
  templateUrl: 'tab1.page.html',
  styleUrls: ['tab1.page.scss'],
  imports: [IonHeader, IonToolbar, IonTitle, IonContent],
})
export class Tab1Page implements OnDestroy, ViewDidEnter {
  private map!: Map;
  private mapInitialized = false;
  private subscription?: Subscription;

  constructor(private parkingService: ParkingSimulationService) {}

  ionViewDidEnter(): void {
    if (!this.mapInitialized) {
      this.initMap();
      this.mapInitialized = true;
    } else {
      this.map.resize();
    }
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
    this.map?.remove();
  }

  private initMap(): void {
    this.map = new Map({
      container: 'map',
      style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
      center: [2.6553, 48.5394],
      zoom: 14.5,
    });

    this.map.addControl(new NavigationControl(), 'top-right');

    this.map.on('load', () => {
      this.addStreets();
      this.addSchools();

      this.subscription = combineLatest([
        this.parkingService.hourOverride,
        this.parkingService.useRealTime,
      ]).subscribe(() => {
        this.updateColors();
      });
    });
  }

  private addStreets(): void {
    this.map.addSource('parking-streets', {
      type: 'geojson',
      data: this.buildGeoJSON(),
    });

    this.map.addLayer({
      id: 'parking-lines',
      type: 'line',
      source: 'parking-streets',
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': ['get', 'color'],
        'line-width': 6,
        'line-opacity': 0.85,
      },
    });

    this.map.on('click', 'parking-lines', (e) => {
      if (!e.features?.length) return;
      const props = e.features[0].properties!;
      const levelLabel = this.getLevelLabel(props['level']);

      new Popup({ offset: 10 })
        .setLngLat(e.lngLat)
        .setHTML(`
          <strong>${props['name']}</strong><br>
          Disponibilité : <span style="color:${props['color']};font-weight:bold">${levelLabel}</span><br>
          Places libres : ${props['freeSpots']} / ${props['capacity']}<br>
          <small>Proche de : ${props['nearestSchool']}</small>
        `)
        .addTo(this.map);
    });

    this.map.on('mouseenter', 'parking-lines', () => {
      this.map.getCanvas().style.cursor = 'pointer';
    });
    this.map.on('mouseleave', 'parking-lines', () => {
      this.map.getCanvas().style.cursor = '';
    });
  }

  private addSchools(): void {
    MELUN_SCHOOLS.forEach(school => {
      const el = document.createElement('div');
      el.className = 'school-marker';
      el.textContent = '🏫';

      new Marker({ element: el })
        .setLngLat([school.coordinates[1], school.coordinates[0]])
        .setPopup(
          new Popup({ offset: 15 })
            .setHTML(`<strong>${school.name}</strong><br><em>${school.type}</em>`)
        )
        .addTo(this.map);
    });
  }

  private updateColors(): void {
    const source = this.map.getSource('parking-streets') as GeoJSONSource;
    if (!source) return;
    source.setData(this.buildGeoJSON());
  }

  private buildGeoJSON(): GeoJSON.FeatureCollection {
    return {
      type: 'FeatureCollection',
      features: MELUN_PARKING_SEGMENTS.map(segment => {
        const availability = this.parkingService.getAvailability(segment);
        return {
          type: 'Feature',
          properties: {
            id: segment.id,
            name: segment.name,
            color: availability.color,
            level: availability.level,
            freeSpots: availability.estimatedFreeSpots,
            capacity: segment.capacity,
            nearestSchool: segment.nearestSchool,
          },
          geometry: {
            type: 'LineString',
            coordinates: segment.coordinates.map(([lat, lng]) => [lng, lat]),
          },
        };
      }),
    };
  }

  private getLevelLabel(level: string): string {
    switch (level) {
      case AvailabilityLevel.AVAILABLE: return 'Disponible';
      case AvailabilityLevel.MODERATE: return 'Modéré';
      case AvailabilityLevel.SATURATED: return 'Saturé';
      default: return level;
    }
  }
}
