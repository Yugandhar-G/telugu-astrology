import { SavedChart } from '@/types/user';
import { KundaliData } from '@/types/astrology';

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

export async function uploadPDFToDrive(
  filename: string,
  pdfBlob: Blob
): Promise<string> {
  const formData = new FormData();
  formData.append('pdf', pdfBlob, filename);
  formData.append('filename', filename);

  const res = await fetch('/api/drive/upload-pdf', {
    method: 'POST',
    body: formData,
  });
  // The platform can answer with a non-JSON body (e.g. its own 413 page).
  let json: { success?: boolean; error?: string; data?: { url?: string } } | null = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  if (!res.ok || !json?.success || !json.data?.url) {
    throw new Error(json?.error || uploadErrorForStatus(res.status));
  }
  return json.data.url;
}

function uploadErrorForStatus(status: number): string {
  if (status === 401) return 'Please log in again to save PDFs';
  if (status === 413) return 'PDF too large (max 4 MB)';
  if (status === 503) return 'Storage is not configured';
  return `Failed to upload PDF (HTTP ${status})`;
}
