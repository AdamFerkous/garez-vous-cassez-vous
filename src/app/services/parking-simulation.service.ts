import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { StreetSegment, AvailabilityResult, AvailabilityLevel, SchoolProximity, ParkingZone } from '../models/parking.model';
import { MELUN_PARKING_SEGMENTS } from '../data/melun-parking.data';

@Injectable({ providedIn: 'root' })
export class ParkingSimulationService {

  // ── Courbe réaliste d'occupation urbaine de base ──
  // Résidents garés la nuit (~45%), activité commerciale le jour,
  // pointes matin/midi/soir, jamais en dessous de 35%.
  private readonly BASE_OCCUPANCY: number[] = [
    //  0h    1h    2h    3h    4h    5h
    0.45, 0.42, 0.40, 0.38, 0.38, 0.40,
    //  6h    7h    8h    9h   10h   11h
    0.48, 0.62, 0.72, 0.68, 0.58, 0.55,
    // 12h   13h   14h   15h   16h   17h
    0.65, 0.58, 0.55, 0.55, 0.60, 0.72,
    // 18h   19h   20h   21h   22h   23h
    0.65, 0.55, 0.50, 0.48, 0.46, 0.45,
  ];

  // ── Impact école (ajouté en + de la base, pas un multiplicateur) ──
  // Pendant les heures scolaires uniquement
  private readonly SCHOOL_IMPACT: Record<SchoolProximity, number> = {
    [SchoolProximity.ADJACENT]: 0.25,  // +25% devant l'école
    [SchoolProximity.NEAR]: 0.15,      // +15% rue à côté
    [SchoolProximity.MODERATE]: 0.07,  // +7% quartier
    [SchoolProximity.FAR]: 0.02,       // +2% négligeable
  };

  // ── Profil horaire de l'impact école (quand les étudiants arrivent/partent) ──
  // 0 = pas d'impact, 1 = impact max
  private readonly SCHOOL_HOUR_PROFILE: number[] = [
    // 0h    1h    2h    3h    4h    5h
    0.00, 0.00, 0.00, 0.00, 0.00, 0.00,
    // 6h    7h    8h    9h   10h   11h
    0.00, 0.40, 1.00, 0.90, 0.50, 0.45,
    // 12h   13h   14h   15h   16h   17h
    0.60, 0.70, 0.55, 0.50, 0.65, 0.85,
    // 18h   19h   20h   21h   22h   23h
    0.20, 0.00, 0.00, 0.00, 0.00, 0.00,
  ];

  // ── Bonus zone centre-ville (toujours plus dense) ──
  private readonly ZONE_BONUS: Record<ParkingZone, number> = {
    [ParkingZone.CENTRE]: 0.08,
    [ParkingZone.NORD]: 0.03,
    [ParkingZone.SUD]: 0.02,
    [ParkingZone.EST]: 0.01,
    [ParkingZone.OUEST]: 0.00,
  };

  private hourOverride$ = new BehaviorSubject<number | null>(null);
  private useRealTime$ = new BehaviorSubject<boolean>(true);

  get hourOverride() { return this.hourOverride$; }
  get useRealTime() { return this.useRealTime$; }

  getCurrentHour(): number {
    if (!this.useRealTime$.value && this.hourOverride$.value !== null) {
      return this.hourOverride$.value;
    }
    return new Date().getHours();
  }

  setHourOverride(hour: number): void {
    this.hourOverride$.next(hour);
  }

  setUseRealTime(value: boolean): void {
    this.useRealTime$.next(value);
    if (value) {
      this.hourOverride$.next(null);
    }
  }

  getAvailability(segment: StreetSegment, hour?: number): AvailabilityResult {
    const h = hour ?? this.getCurrentHour();

    // 1. Base urbaine (résidents + activité commerciale)
    let occupancy = this.BASE_OCCUPANCY[h];

    // 2. Bonus zone (centre-ville toujours plus chargé)
    occupancy += this.ZONE_BONUS[segment.zone];

    // 3. Impact école : additionnel, pondéré par le profil horaire
    const schoolProfile = this.SCHOOL_HOUR_PROFILE[h];
    const schoolImpact = this.SCHOOL_IMPACT[segment.schoolProximity];
    occupancy += schoolImpact * schoolProfile;

    // 4. Facteur capacité : les petites rues saturent plus vite
    //    (moins de marge d'erreur, un seul véhicule pèse plus)
    if (segment.capacity <= 10) {
      occupancy += 0.05;
    } else if (segment.capacity >= 25) {
      occupancy -= 0.03;
    }

    // 5. Jitter déterministe par segment (même résultat pour un segment/heure donné)
    const hash = this.hashCode(segment.id + h);
    const jitter = ((hash % 100) / 100 - 0.5) * 0.08; // ±4%
    occupancy += jitter;

    // Clamp entre 0.15 (jamais totalement vide) et 0.98
    occupancy = Math.max(0.15, Math.min(0.98, occupancy));

    let level: AvailabilityLevel;
    let color: string;

    if (occupancy > 0.80) {
      level = AvailabilityLevel.SATURATED;
      color = '#F44336';
    } else if (occupancy > 0.50) {
      level = AvailabilityLevel.MODERATE;
      color = '#FF9800';
    } else {
      level = AvailabilityLevel.AVAILABLE;
      color = '#4CAF50';
    }

    const estimatedFreeSpots = Math.max(0, Math.round(segment.capacity * (1 - occupancy)));

    return {
      segmentId: segment.id,
      level,
      occupancyRate: occupancy,
      estimatedFreeSpots,
      color,
    };
  }

  getAllAvailabilities(hour?: number): { segment: StreetSegment; availability: AvailabilityResult }[] {
    return MELUN_PARKING_SEGMENTS.map(segment => ({
      segment,
      availability: this.getAvailability(segment, hour),
    }));
  }

  // Hash simple et déterministe pour le jitter
  private hashCode(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  }
}
