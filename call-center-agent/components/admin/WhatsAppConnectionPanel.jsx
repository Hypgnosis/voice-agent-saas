'use client';
import { useState } from 'react';
import { Loader2, CheckCircle2, AlertTriangle, ChevronDown, Copy } from 'lucide-react';

// "Option 1" WhatsApp setup: the client's number lives in High ArchyTech's own
// Meta business account. Shows the setup steps and tests the saved connection.
export default function WhatsAppConnectionPanel({ businessId, getToken, savedStatus }) {
    const [testing, setTesting] = useState(false);
    const [result, setResult] = useState(savedStatus ? { ok: true, status: savedStatus } : null);
    const [showGuide, setShowGuide] = useState(false);
    const webhookUrl = typeof window !== 'undefined' ? `${window.location.origin}/api/webhook/whatsapp` : '/api/webhook/whatsapp';

    const test = async () => {
        setTesting(true);
        try {
            const token = await getToken();
            const res = await fetch(`/api/businesses/${businessId}/whatsapp`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
            setResult(await res.json());
        } catch (e) {
            setResult({ ok: false, error: e.message });
        }
        setTesting(false);
    };

    const s = result?.status;
    return (
        <div className="space-y-3 pt-2 border-t border-border-clinical">
            <div className="flex items-center gap-3 flex-wrap">
                <button type="button" onClick={test} disabled={testing} className="bg-archytech-violet/10 text-archytech-violet px-4 py-2 rounded-lg text-sm font-semibold border border-archytech-violet/20 hover:bg-archytech-violet/20 transition-colors flex items-center gap-2 disabled:opacity-50">
                    {testing && <Loader2 size={14} className="animate-spin" />} Test connection
                </button>
                <span className="text-[10px] text-mercury/40">Save changes first. It uses the saved ID and token.</span>
            </div>

            {result && (result.ok ? (
                <div className="rounded-lg border border-green-400/30 bg-green-400/5 p-3 text-xs text-green-100/80 space-y-1">
                    <p className="flex items-center gap-1.5 text-green-300 font-semibold"><CheckCircle2 size={14} /> Connected: {s.display_number} · {s.verified_name}</p>
                    <p>Quality: {s.quality_rating || 'n/a'} · Display name: {s.name_status || 'n/a'} · Messaging tier: {s.messaging_limit_tier || 'n/a'}</p>
                    <p className="text-mercury/40">Token: {s.uses_platform_token ? 'platform (META_ACCESS_TOKEN)' : "this client's own"} · Checked {new Date(s.checked_at).toLocaleString()}</p>
                </div>
            ) : (
                <div className="rounded-lg border border-red-400/30 bg-red-400/5 p-3 text-xs text-red-200/90 flex gap-2">
                    <AlertTriangle size={14} className="shrink-0 mt-0.5" /> {result.error}
                </div>
            ))}

            <button type="button" onClick={() => setShowGuide(!showGuide)} className="text-xs text-mercury/50 hover:text-mercury flex items-center gap-1">
                <ChevronDown size={14} className={showGuide ? 'rotate-180' : ''} /> How to connect a client&apos;s number
            </button>
            {showGuide && (
                <ol className="list-decimal pl-5 space-y-2 text-xs text-mercury/60 leading-relaxed">
                    <li><b>Once per app, webhook:</b> in your Meta app → WhatsApp → Configuration, set the Callback URL to
                        <button type="button" onClick={() => navigator.clipboard.writeText(webhookUrl)} className="mx-1 font-mono text-archytech-violet inline-flex items-center gap-1">{webhookUrl} <Copy size={11} /></button>
                        with your <code>META_VERIFY_TOKEN</code>, and subscribe to the <code>messages</code> field.</li>
                    <li><b>Add the number:</b> in Meta Business Suite → WhatsApp Manager (your High ArchyTech account) → Phone numbers → Add. Use a new number, or delete the WhatsApp account on it first; a number still active in the WhatsApp app can&apos;t be added this way. Verify it by SMS or call and set the display name to the client&apos;s business name.</li>
                    <li><b>Phone Number ID:</b> copy it from WhatsApp Manager (or the app&apos;s API Setup page) into the field above.</li>
                    <li><b>Token (one for all clients):</b> Business Settings → System users → create an admin system user → assign your app and the WhatsApp account → Generate token with <code>whatsapp_business_messaging</code> and <code>whatsapp_business_management</code>, expiration <b>Never</b>. Put it in <code>META_ACCESS_TOKEN</code> and leave the per-client token blank. Don&apos;t use the 24-hour token from API Setup.</li>
                    <li><b>New WhatsApp accounts only:</b> subscribe your app to it once (Graph API Explorer: <code>POST /&lt;WABA-ID&gt;/subscribed_apps</code> with the system user token), or messages won&apos;t reach the webhook.</li>
                    <li><b>Billing and limits:</b> add a payment method to the WhatsApp account (Meta bills you; re-bill the client). Replies to customers who write first are not limited; verifying High ArchyTech in Meta Business raises the limit on chats you start.</li>
                    <li>Save, press <b>Test connection</b>, then message the number from your phone.</li>
                </ol>
            )}
        </div>
    );
}
