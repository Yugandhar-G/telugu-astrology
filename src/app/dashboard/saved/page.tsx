'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/shared/Button';
import { Loading } from '@/components/shared/Loading';
import { SessionExpiredNotice } from '@/components/SessionExpiredNotice';
import { TELUGU_LABELS } from '@/lib/constants/telugu-labels';
import {
  deleteSavedPdf,
  INITIAL_SAVED_LIST,
  loadSavedList,
  toErrorState,
  type SavedListState,
  type SavedPDF,
} from '@/lib/drive/client';

const RETURN_TO = '/dashboard/saved';

export default function SavedChartsPage() {
  // The server layout and middleware already guarantee a session under
  // /dashboard, so the list loads on mount without waiting for client auth
  // state; a 401 (expired session) is shown as such, never as an empty list.
  const [list, setList] = useState<SavedListState>(INITIAL_SAVED_LIST);
  const [actionError, setActionError] = useState<ReturnType<typeof toErrorState> | null>(null);
  const [deletingUrl, setDeletingUrl] = useState<string | null>(null);

  const reload = useCallback(() => {
    let cancelled = false;
    setList(INITIAL_SAVED_LIST);
    setActionError(null);
    loadSavedList().then((next) => {
      if (!cancelled) setList(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => reload(), [reload]);

  async function handleDelete(pdf: SavedPDF) {
    if (deletingUrl || list.status !== 'ready') return;
    const confirmed = window.confirm(`Delete "${pdf.name}"? This cannot be undone.`);
    if (!confirmed) return;

    setDeletingUrl(pdf.url);
    setActionError(null);
    const previous = list.pdfs;
    setList({ status: 'ready', pdfs: previous.filter((p) => p.url !== pdf.url) });

    try {
      await deleteSavedPdf(pdf.pathname);
    } catch (err) {
      setList({ status: 'ready', pdfs: previous });
      const state = toErrorState(err);
      setActionError(state.sessionExpired ? state : { ...state, message: `Could not delete: ${state.message}` });
    } finally {
      setDeletingUrl(null);
    }
  }

  if (list.status === 'loading') {
    return <Loading text={TELUGU_LABELS.common.loading} />;
  }

  const error = list.status === 'error' ? list : actionError;
  const pdfs = list.status === 'ready' ? list.pdfs : [];

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-900 mb-6">
        <span className="font-telugu">{TELUGU_LABELS.nav.saved}</span>
      </h1>

      {error?.sessionExpired && <SessionExpiredNotice returnTo={RETURN_TO} />}
      {error && !error.sessionExpired && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
          {error.message}
          {list.status === 'error' && (
            <Button variant="outline" size="sm" onClick={reload} className="ml-2 min-h-[44px]">
              Retry
            </Button>
          )}
        </div>
      )}

      {list.status === 'ready' && pdfs.length === 0 ? (
        <div className="bg-white rounded-lg shadow-md p-6 text-center">
          <p className="text-gray-600">No saved charts found.</p>
          <p className="text-sm text-gray-500 mt-1">
            Charts saved from the Kundali page will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {pdfs.map((pdf) => {
            const isDeleting = deletingUrl === pdf.url;
            return (
              <div
                key={pdf.url}
                className="bg-white rounded-lg shadow-md p-5 hover:shadow-lg transition-shadow flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => window.open(pdf.url, '_blank')}
                  className="text-left flex-1"
                >
                  <h3 className="text-lg font-semibold text-gray-900 truncate">
                    {pdf.name}
                  </h3>
                  <p className="text-sm text-gray-500 mt-1">
                    {new Date(pdf.uploadedAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                  <p className="text-sm text-gray-400 mt-1">
                    {(pdf.size / 1024).toFixed(0)} KB
                  </p>
                  <p className="text-xs text-primary-600 mt-2">
                    Tap to open PDF
                  </p>
                </button>

                <div className="mt-3 flex justify-end border-t pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDelete(pdf)}
                    disabled={isDeleting}
                  >
                    {isDeleting ? 'Deleting…' : 'Delete'}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
