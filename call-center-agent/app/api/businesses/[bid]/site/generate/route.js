// POST: read the business's website and write the site copy.
// Photos are generated afterwards, one per request, by ../image — each step
// stays short enough for a serverless function's time limit.

import { NextResponse } from 'next/server';
import { handleAuthError } from '@/lib/auth/verifySession';
import { requireSiteAccess, editorSite } from '@/lib/sites/store';
import { generateSiteDraft, SiteDraftError } from '@/lib/sites/generate';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request, { params }) {
    let session, business;
    try {
        const { bid } = await params;
        ({ session, business } = await requireSiteAccess(request, bid));
    } catch (e) {
        return handleAuthError(e);
    }

    try {
        const body = await request.json().catch(() => ({}));
        const draft = await generateSiteDraft(business, {
            uid: session.uid,
            sourceUrl: String(body.source_url || '').trim(),
            notes: String(body.notes || '').slice(0, 1500),
            lang: body.lang,
            template: body.template,
        });
        return NextResponse.json({
            site: editorSite(draft.site),
            image_slots: draft.imageSlots,
            knowledge_base_filled: draft.knowledgeBaseFilled,
            pages_read: draft.pagesRead,
        });
    } catch (e) {
        if (e instanceof SiteDraftError) return NextResponse.json({ error: e.message }, { status: e.status });
        console.error('POST /api/businesses/[bid]/site/generate error:', String(e?.message || e).slice(0, 500));
        if (e?.status === 429) {
            return NextResponse.json({ error: "Google's AI quota for this key is used up for the moment. Try again later, or add a paid key under AI Credentials." }, { status: 429 });
        }
        return NextResponse.json({ error: 'Could not generate the site. Try again in a minute.' }, { status: 502 });
    }
}
