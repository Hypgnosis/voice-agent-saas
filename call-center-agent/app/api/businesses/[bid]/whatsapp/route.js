// POST: test this business's WhatsApp connection with its saved phone number
// ID and token, and remember the number's public details (display number for
// the website's WhatsApp button, verified name, quality, messaging tier).

import { NextResponse } from 'next/server';
import { handleAuthError } from '@/lib/auth/verifySession';
import { adminDb } from '@/lib/firebase/admin';
import { requireSiteAccess } from '@/lib/sites/store';
import { resolveWhatsAppToken, getPhoneNumberInfo, GRAPH_VERSION } from '@/lib/whatsapp/meta';

export const dynamic = 'force-dynamic';

function explain(e) {
    if (e.code === 190) return 'The access token is expired or invalid. Use a permanent System User token, not the 24-hour test token from the API Setup page.';
    if (e.code === 100 && e.subcode === 33) return "Meta can't find that Phone Number ID with this token. Check the ID, and that the System User has this WhatsApp account assigned.";
    if (e.code === 10 || e.code === 200) return 'The token is missing the whatsapp_business_management / whatsapp_business_messaging permissions.';
    return e.message || 'Meta rejected the request.';
}

export async function POST(request, { params }) {
    let business;
    try {
        const { bid } = await params;
        ({ business } = await requireSiteAccess(request, bid));
    } catch (e) {
        return handleAuthError(e);
    }

    if (!business.whatsapp_number_id) {
        return NextResponse.json({ ok: false, error: 'Add the Meta Phone Number ID and save first.' }, { status: 400 });
    }
    const token = resolveWhatsAppToken(business);
    if (!token) {
        return NextResponse.json({ ok: false, error: 'No WhatsApp token: add one for this client, or set META_ACCESS_TOKEN for the platform.' }, { status: 400 });
    }

    try {
        const info = await getPhoneNumberInfo(business.whatsapp_number_id, token);
        const status = {
            display_number: info.display_phone_number || '',
            verified_name: info.verified_name || '',
            quality_rating: info.quality_rating || '',
            name_status: info.name_status || '',
            code_verification_status: info.code_verification_status || '',
            messaging_limit_tier: info.messaging_limit_tier || '',
            checked_at: new Date().toISOString(),
            graph_version: GRAPH_VERSION,
            uses_platform_token: !business.integrations?.whatsapp_access_token,
        };
        await adminDb.collection('businesses').doc(business.id).update({
            whatsapp_display_number: status.display_number,
            whatsapp_status: status,
        });
        return NextResponse.json({ ok: true, status });
    } catch (e) {
        console.error('WhatsApp connection test failed:', e.code, e.subcode, e.message);
        return NextResponse.json({ ok: false, error: explain(e) }, { status: 200 });
    }
}
