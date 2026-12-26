import { create } from 'zustand';

export interface MallProduct {
  id: string;
  shop: string;
  name: string;
  price: number;
  buy: string;
  tag: 'drop' | 'trending' | 'best';
  day: number;
  usual?: number;
  surge?: number;
  line?: number[];
  warm?: true;
  /** The photo, cut out of its background when the mall opened. */
  pic?: string;
}

/** What you are doing: the walker sets it, the controls on screen follow it. */
export type Mode = 'load' | 'intro' | 'walk' | 'fly' | 'sky' | 'sit' | 'bloom' | 'gift' | 'held' | 'belt';
export type SheetName = 'basket' | 'map' | 'about' | 'finale';

export interface Note {
  text: string;
  button?: string;
  run?: () => void;
}

export interface MallState {
  mode: Mode;
  progress: number;
  /** Today's shops, known once the shelves have arrived, and why the mall could not open. */
  doors: { id: string; name: string }[];
  sorry: 'webgl' | 'empty' | 'load' | null;
  cart: string[];
  budget: number;
  sheet: SheetName | null;
  /** The product in your hand, and the kind of flower it came out of. */
  held: { id: string; flower?: string } | null;
  /** The product in front at the table you stand at. */
  front: string | null;
  note: Note | null;
  /** Shops you have been in, and secrets you came across. */
  seen: string[];
  /** Shows which thumb walks and which one looks. */
  hint: boolean;
  /** Kinds of flower in your garden, with how many of each. */
  garden: Record<string, number>;
  night: boolean;
  rain: boolean;
  sound: boolean;
  /** Guided: you tap where to go and the view follows. Otherwise you walk with the stick. */
  easy: boolean;
}

export const FRESH: MallState = {
  mode: 'load',
  progress: 0.04,
  doors: [],
  sorry: null,
  cart: [],
  budget: 50,
  sheet: null,
  held: null,
  front: null,
  note: null,
  seen: [],
  hint: false,
  garden: {},
  night: false,
  rain: false,
  sound: false,
  easy: false,
};

export const useMall = create<MallState>(() => FRESH);
