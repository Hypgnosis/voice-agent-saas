import { decrypt, isEncrypted } from '@/lib/crypto/vault';

// Each business may bring its own Gemini API key (billed under their own
// account) via the vault-encrypted integrations.gemini_api_key field.
// Falls back to the platform key for tenants who haven't set one.
export function resolveGeminiKey(business) {
    let key = business?.integrations?.gemini_api_key || '';
    if (key && isEncrypted(key)) {
        try {
            key = decrypt(key);
        } catch (e) {
            console.error('Failed to decrypt gemini_api_key for tenant, falling back to platform key:', e.message);
            key = '';
        }
    }
    return key || process.env.GEMINI_API_KEY || '';
}
