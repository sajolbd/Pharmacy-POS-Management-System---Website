'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import { BrandLogo, Button, Card } from '@/components/ui/Primitives';
import { SiteCreditFooter } from '@/components/layout/SiteCreditFooter';
import { api, ApiClientError } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.post('/auth/forgot-password', { email: email.trim() });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to send reset code');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center p-4 sm:p-6">
      <Card className="w-full max-w-md p-6 sm:p-8">
        <Link href="/">
          <BrandLogo subtitle="Account Recovery" />
        </Link>

        {!sent ? (
          <>
            <h1 className="text-2xl font-extrabold text-ink mt-6">Forgot your password?</h1>
            <p className="text-xs sm:text-sm text-ink-3 mt-1">
              Enter your registered email address and we&apos;ll send a 6-digit verification code to
              reset your password.
            </p>

            {error && (
              <div className="mt-4 p-3 rounded-xl bg-[var(--danger-soft)] border border-[var(--danger)]/40 text-xs font-semibold text-[var(--danger)]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 mt-6">
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@pharmacy.com"
                    className="tc-input pl-10"
                  />
                </div>
              </div>

              <Button type="submit" disabled={submitting} size="lg" className="w-full">
                {submitting ? 'Sending Reset Code...' : 'Send 6-Digit Reset Code'}{' '}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>
          </>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-brand/15 text-brand flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-ink">Check your email</h1>
              <p className="text-xs sm:text-sm text-ink-3 mt-1">
                If an account exists for <strong className="text-ink">{email.trim()}</strong>, a
                6-digit verification code (valid for 15 minutes) has been sent.
              </p>
            </div>
            <Link
              href={`/reset-password?email=${encodeURIComponent(email.trim())}`}
              className="tc-btn-brand w-full py-3 text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              Enter 6-Digit Code &amp; Reset Password <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-line text-center">
          <Link
            href="/login"
            className="text-xs font-bold text-ink-2 hover:text-brand inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
          </Link>
        </div>
      </Card>
      <SiteCreditFooter compact className="mt-4 border-t-0" />
    </div>
  );
}
