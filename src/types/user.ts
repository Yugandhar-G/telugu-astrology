// User-related type definitions

import { KundaliData } from './astrology';

export interface SavedChart {
  id: string;
  personName: string;
  birthData: KundaliData & { sankalpam?: string };
  chartType: 'kundali' | 'transit' | 'dasha';
  createdAt: string;
  updatedAt: string;
}
