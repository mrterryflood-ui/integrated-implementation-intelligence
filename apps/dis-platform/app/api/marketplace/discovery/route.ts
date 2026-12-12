import { createCore5DiscoveryHandler } from '../../../../lib/ecosystem/core5-discovery';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 15;

// This route deliberately bypasses private account/database requirements only
// for fixed public reads. No referral, matching, enrollment or write is exposed.
export const POST = createCore5DiscoveryHandler();
