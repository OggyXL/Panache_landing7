import type { Category, GarmentType, Occasion, Pattern } from "./catalog";

export interface Item {
  id: string;
  name: string;
  category: Category;
  type: GarmentType;
  color: string;
  pattern: Pattern;
  occasions: Occasion[];
  warmth: number;
  rainproof: boolean;
  brand: string;
  size: string;
  cost: number | null;
  boughtOn: string | null;
  notes: string;
  tags: string[];
  favourite: boolean;
  inWash: boolean;
  archived: boolean;
  photoId: string | null;
  /** Came with the sample wardrobe. */
  sample: boolean;
  createdOn: string;
}

export interface Outfit {
  id: string;
  name: string;
  itemIds: string[];
  occasion: Occasion;
  notes: string;
  favourite: boolean;
  createdOn: string;
}

/** One outfit on one day of the calendar, either planned or actually worn. */
export interface Entry {
  id: string;
  date: string;
  itemIds: string[];
  outfitId: string | null;
  occasion: Occasion;
  worn: boolean;
}

export interface DayWeather {
  high: number;
  low: number;
  rain: boolean;
}

export interface TripDay extends DayWeather {
  date: string;
  occasion: Occasion;
  itemIds: string[];
}

export interface PackExtra {
  id: string;
  label: string;
  packed: boolean;
}

export interface Trip {
  id: string;
  name: string;
  destination: string;
  packLight: boolean;
  days: TripDay[];
  packed: string[];
  extras: PackExtra[];
}

export interface Place {
  name: string;
  lat: number;
  lon: number;
}

export interface Profile {
  name: string;
  email: string;
  place: Place | null;
  fahrenheit: boolean;
  currency: string;
}

export interface Wardrobe {
  profile: Profile;
  items: Item[];
  outfits: Outfit[];
  entries: Entry[];
  trips: Trip[];
}
