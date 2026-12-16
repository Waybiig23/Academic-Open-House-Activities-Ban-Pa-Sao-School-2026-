export type ZoneId =
  | 'dome'
  | 'west-shops'
  | 'east-tents'
  | 'south-courtyard'
  | 'buildings';

export type PointCategory =
  | 'stage'
  | 'tent'
  | 'indoor-booth'
  | 'shop'
  | 'booth'
  | 'seating'
  | 'building'
  | 'entrance'
  | 'plaza';

export type RoofType =
  | 'flat'
  | 'gable-ns'
  | 'gable-ew'
  | 'tent'
  | 'indoor-booth'
  | 'shop'
  | 'awning'
  | 'stage'
  | 'seating'
  | 'gate'
  | 'plaza';

export interface ZoneMeta {
  id: ZoneId;
  name: string;
  shortName: string;
  description: string;
  color: string;
  roofColor: string;
  wallLeftColor: string;
  wallFrontColor: string;
}

export interface PointGeometry {
  x: number;
  y: number;
  w: number;
  d: number;
  z0: number;
  z1: number;
  roofType: RoofType;
  customRoofColor?: string;
  customWallColor?: string;
}

export interface CampusPoint {
  id: string;
  code: string;
  name: string;
  zoneId: ZoneId;
  category: PointCategory;
  parentTentId?: string;
  responsible: string;
  coordinators: string;
  activityTitle: string;
  description: string;
  schedule: string;
  highlights: string[];
  geometry: PointGeometry;
}

export type DomeVisibility = 'translucent' | 'solid' | 'hidden';
export type MapInteractionMode = 'pan' | 'rotate' | 'arrange';
