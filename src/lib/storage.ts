import { SavedChart } from '@/types/user';
import { KundaliData } from '@/types/astrology';
import { uploadPdf } from '@/lib/drive/client';

const CHARTS_KEY = 'astrology_saved_charts';

export function getSavedCharts(): SavedChart[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CHARTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveChartLocally(
  personName: string,
  birthData: KundaliData & { sankalpam?: string },
  chartType: 'kundali' | 'transit' | 'dasha' = 'kundali'
): void {
  const charts = getSavedCharts();
  const now = new Date().toISOString();
  charts.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    personName,
    birthData,
    chartType,
    createdAt: now,
    updatedAt: now,
  });
  localStorage.setItem(CHARTS_KEY, JSON.stringify(charts));
}

/** Uploads a PDF to the owner's store; throws DriveError (see src/lib/drive/client.ts). */
export async function uploadPDFToDrive(filename: string, pdfBlob: Blob): Promise<string> {
  return uploadPdf(filename, pdfBlob);
}
