'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Loader2, Lock, ArrowRight, ArrowLeft, AlertTriangle, Mail } from 'lucide-react';
import { auth } from '@/lib/firebase/client';
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import Orb from '@/components/brand/Orb';
import { CrownMark, Wordmark } from '@/components/brand/Brand';
import { IconInput } from '@/components/app/ui';

// ═══════════════════════════════════════════════════════════════════════════
// SIGN IN — Firebase Auth (email + password). Admins go to the command
// center; clients go to their own agent's dashboard.
// ═══════════════════════════════════════════════════════════════════════════
export default function PortalPage() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [notice, setNotice] = useState('');

    // Firebase emails a reset link. The same message shows whether or not the
    // address has an account, so this can't be used to probe for accounts.
    const handleReset = async () => {
        setError('');
        setNotice('');
        if (!email.trim()) {
            setError('Enter your email above, then press "Forgot password?" again.');
            return;
        }
        try {
            await sendPasswordResetEmail(auth, email.trim());
        } catch (err) {
            if (err.code === 'auth/invalid-email') { setError('That email address doesn’t look right'); return; }
            if (err.code === 'auth/too-many-requests') { setError('Too many attempts. Please wait a moment and try again.'); return; }
        }
        setNotice('If an account exists for that email, a reset link is on its way. Check your inbox.');
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');
        if (!email.trim() || !password.trim()) {
            setError('Email and password are required');
            return;
        }

        setLoading(true);
        try {
            const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
            const user = userCredential.user;
            const idToken = await user.getIdToken();

            sessionStorage.setItem('portal_token', idToken);
            sessionStorage.setItem('portal_uid', user.uid);
            sessionStorage.setItem('portal_email', user.email || '');

            // Admins see every business, so send them to the command center
            // instead of whichever business happens to sort first.
            const roleRes = await fetch('/api/auth/verify-master', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${idToken}` },
            });
            if (roleRes.ok) {
                window.location.href = '/admin/super';
                return;
            }

            const res = await fetch('/api/businesses', { headers: { 'Authorization': `Bearer ${idToken}` } });
            if (res.ok) {
                const businesses = await res.json();
                if (businesses.length > 0) {
                    window.location.href = `/admin/${businesses[0].slug}`;
                    return;
                }
                setError('No agents are linked to this account yet. Ask your administrator to add you.');
            } else {
                setError('We couldn’t load your dashboard. Please try again.');
            }
        } catch (err) {
            switch (err.code) {
                case 'auth/invalid-email':
                    setError('That email address doesn’t look right');
                    break;
                case 'auth/user-disabled':
                    setError('This account has been disabled');
                    break;
                case 'auth/user-not-found':
                case 'auth/wrong-password':
                case 'auth/invalid-credential':
                    setError('Wrong email or password');
                    break;
                case 'auth/too-many-requests':
                    setError('Too many attempts. Please wait a moment and try again.');
                    break;
                default:
                    setError('Sign-in failed. Please try again.');
            }
        }
        setLoading(false);
    };

    return (
        <main className="relative grid min-h-[100svh] bg-canvas text-ink lg:grid-cols-[1.1fr_1fr]">
            <div className="grain" aria-hidden />

            {/* brand side */}
            <section className="relative hidden overflow-hidden border-r border-line lg:block">
                <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_58%,rgba(92,60,230,.18),transparent)]" />
                <div className="relative flex h-full flex-col justify-between p-10">
                    <Link href="/"><Wordmark size={26} /></Link>
                    <div className="mx-auto w-[min(70vh,560px)]">
                        <Orb label="Reysponde" />
                    </div>
                    <p className="display max-w-md text-[2rem] leading-[1.1] text-ink">
                        Every customer, answered <span className="italic">in your name.</span>
                    </p>
                </div>
            </section>

            {/* form side */}
            <section className="relative flex flex-col px-6 py-6 sm:px-10">
                <div className="flex items-center justify-between">
                    <Link href="/" className="btn btn-ghost btn-sm -ml-2"><ArrowLeft size={15} /> Home</Link>
                    <span className="lg:hidden"><CrownMark size={22} /></span>
                </div>

                <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12 animate-rise">
                    <div className="mx-auto mb-8 w-40 lg:hidden"><Orb follow={false} /></div>
                    <h1 className="display text-[2.4rem] leading-tight">Welcome back</h1>
                    <p className="mt-2 text-ink-soft">Sign in to manage your agent, its website and its conversations.</p>

                    <form onSubmit={handleLogin} className="mt-9 space-y-5">
                        <label className="block">
                            <span className="field-label">Email</span>
                            <IconInput icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoFocus autoComplete="email" className="h-11" />
                        </label>
                        <div>
                            <div className="flex items-center justify-between">
                                <label htmlFor="portal-password" className="field-label">Password</label>
                                <button type="button" onClick={handleReset} className="mb-1.5 text-xs text-ink-mute underline decoration-line-strong underline-offset-4 hover:text-ink">Forgot password?</button>
                            </div>
                            <IconInput id="portal-password" icon={Lock} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" className="h-11" />
                        </div>

                        {notice && (
                            <p role="status" className="rounded-xl border border-ok/25 bg-ok/[0.07] px-3 py-2.5 text-sm text-ink-soft animate-fade">{notice}</p>
                        )}
                        {error && (
                            <p role="alert" className="flex items-start gap-2 rounded-xl border border-bad/25 bg-bad/10 px-3 py-2.5 text-sm text-bad animate-fade">
                                <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {error}
                            </p>
                        )}

                        <button type="submit" disabled={loading || !email.trim() || !password.trim()} className="btn btn-primary btn-lg w-full">
                            {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                            {loading ? 'Signing in' : 'Sign in'}
                            {!loading && <ArrowRight size={16} />}
                        </button>
                    </form>

                    <p className="mt-8 text-center text-sm text-ink-mute">
                        Not a client yet? <Link href="/#demo" className="text-ink-soft underline decoration-line-strong underline-offset-4 hover:text-ink">Book a demo</Link>
                    </p>
                </div>

                <p className="text-center text-xs text-ink-mute">Protected by Firebase Authentication · Reysponde by High ArchyTech</p>
            </section>
        </main>
    );
}
