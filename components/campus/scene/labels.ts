import type { BuildingInfo } from "./architecture";

/*
 * Display names for generated buildings. Kept free of three.js so the page
 * bundle can import it without pulling in the 3D engine.
 */

const KIND_LABEL: Record<BuildingInfo["kind"], string> = {
  landmark: "Main academic block",
  academic: "Academic building",
  hostel: "Hostel",
  auditorium: "Auditorium",
  guest: "Guest house",
  small: "Campus building",
  shed: "Workshop / shed",
};

export const buildingKindLabel = (info: BuildingInfo) => KIND_LABEL[info.kind];

export const buildingLabel = (info: BuildingInfo) => info.name ?? KIND_LABEL[info.kind];
