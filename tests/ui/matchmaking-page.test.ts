// Matchmaking page: no false empty state before the saved charts load (review round 2 code MAJOR-1).
// Static render in node (no window, no effects): this is exactly the first paint.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import MatchmakingPage from '@/app/dashboard/matchmaking/page';
import { TELUGU_LABELS } from '@/lib/constants/telugu-labels';

const EMPTY_TEXT = 'No saved charts found.';

describe('matchmaking page: no false empty state', () => {
  it('first render shows the loading state, not the empty state, and needs no client auth context', () => {
    // At 9a57320 the page called useAuth() and loaded charts only once `user` was set,
    // so without a resolved session it rendered EMPTY_TEXT (and threw without an AuthProvider).
    const html = renderToStaticMarkup(React.createElement(MatchmakingPage));
    expect(html).toContain(TELUGU_LABELS.common.loading);
    expect(html).not.toContain(EMPTY_TEXT);
  });
});
