export enum SchoolProximity {
  ADJACENT = 'adjacent',
  NEAR = 'near',
  MODERATE = 'moderate',
  FAR = 'far',
}

export enum AvailabilityLevel {
  AVAILABLE = 'available',
  MODERATE = 'moderate',
  SATURATED = 'saturated',
}

export enum ParkingZone {
  CENTRE = 'centre',
  NORD = 'nord',
  SUD = 'sud',
  EST = 'est',
  OUEST = 'ouest',
}

export interface StreetSegment {
  id: string;
  name: string;
  coordinates: [number, number][];
  capacity: number;
  schoolProximity: SchoolProximity;
  nearestSchool: string;
  zone: ParkingZone;
}

export interface AvailabilityResult {
  segmentId: string;
  level: AvailabilityLevel;
  occupancyRate: number;
  estimatedFreeSpots: number;
  color: string;
}

export interface SchoolLocation {
  name: string;
  coordinates: [number, number];
  type: 'lycee' | 'college' | 'universite' | 'ecole';
}
