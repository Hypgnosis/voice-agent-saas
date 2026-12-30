// GET / PUT the business's generated website draft (owner portal).

import { NextResponse } from 'next/server';
import { handleAuthError } from '@/lib/auth/verifySession';
import { requireSiteAccess, getSite, saveSite, editorSite } from '@/lib/sites/store';
import { sanitizeContent, sanitizePalette, sanitizeLang, sanitizeTemplate, sanitizeTypeface, IMAGE_SLOTS } from '@/lib/sites/schema';
import { IMAGE_PROVIDER, renderWorkerStatus } from '@/lib/sites/images';
import { adminDb } from '@/lib/firebase/admin';
import { newPreviewKey } from '@/lib/onboarding/create';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
    try {
        const { bid } = await params;
        const { business } = await requireSiteAccess(request, bid);
        const [site, renderer] = await Promise.all([
            getSite(business),
            IMAGE_PROVIDER === 'flow' ? renderWorkerStatus(adminDb).catch(() => ({ online: false })) : null,
        ]);
        // Every draft gets a private preview link (/preview/:bid?k=...) the
        // owner can share before publishing.
        if (!site.preview_key) {
            site.preview_key = newPreviewKey();
            await saveSite(business.id, { business_id: business.id, slug: business.slug, preview_key: site.preview_key }, null);
        }
        return NextResponse.json({
            site: editorSite(site),
            business: { id: business.id, name: business.name, slug: business.slug, phone_number: business.phone_number || '', whatsapp_display_number: business.whatsapp_display_number || '' },
            image_provider: IMAGE_PROVIDER,
            renderer,
        });
    } catch (e) {
        return handleAuthError(e);
    }
}

export async function PUT(request, { params }) {
    try {
        const { bid } = await params;
        const { session, business } = await requireSiteAccess(request, bid);
        const body = await request.json().catch(() => ({}));
        const patch = {};
        if (body.content !== undefined) patch.content = sanitizeContent(body.content);
        if (body.palette !== undefined) patch.palette = sanitizePalette(body.palette);
        if (body.lang !== undefined) patch.lang = sanitizeLang(body.lang);
        if (body.template !== undefined) patch.template = sanitizeTemplate(body.template);
        if (body.typeface !== undefined) patch.typeface = sanitizeTypeface(body.typeface);
        if (body.published !== undefined) patch.published = body.published === true;
        if (body.image_prompts && typeof body.image_prompts === 'object') {
            patch.image_prompts = Object.fromEntries(Object.keys(IMAGE_SLOTS).map((s) => [s, String(body.image_prompts[s] || '').slice(0, 1200)]));
        }
        if (!Object.keys(patch).length) return NextResponse.json({ error: 'Nothing to save' }, { status: 400 });

        if (patch.published) {
            // A public page speaks and books for this business: the publisher
            // must confirm they represent it.
            if (body.attest !== true) {
                return NextResponse.json({ error: 'Confirm you represent this business before publishing.' }, { status: 400 });
            }
            const current = await getSite(business);
            const content = patch.content || current.content;
            if (!content.hero_headline) {
                return NextResponse.json({ error: 'Generate or write the site before publishing.' }, { status: 400 });
            }
            patch.publish_attestation = { uid: session.uid, email: session.email || '', at: new Date().toISOString() };
        }
        await saveSite(business.id, { business_id: business.id, slug: business.slug, ...patch }, session.uid);
        const site = await getSite(business);
        return NextResponse.json({ site: editorSite(site) });
    } catch (e) {
        return handleAuthError(e);
    }
}
