'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, KeyRound, Lock, Mail } from 'lucide-react';
import { BrandLogo, Button, Card } from '@/components/ui/Primitives';
import { SiteCreditFooter } from '@/components/layout/SiteCreditFooter';
import { useAuth } from '@/context/AuthContext';
import { api, ApiClientError } from '@/lib/api';

function ResetPasswordInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { toast } = useAuth();

  const [email, setEmail] = useState(params.get('email') || '');
  const [code, setCode] = useState(params.get('code') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/auth/reset-password', {
        email: email.trim(),
        code: code.trim(),
        newPassword,
      });
      toast('Password reset successfully! Sign in with your new password.');
      router.push('/login');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not reset password');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center p-4 sm:p-6">
      <Card className="w-full max-w-md p-6 sm:p-8">
        <Link href="/">
          <BrandLogo subtitle="Reset Password" />
        </Link>

        <h1 className="text-2xl font-extrabold text-ink mt-6">Set a new password</h1>
        <p className="text-xs sm:text-sm text-ink-3 mt-1">
          Enter the 6-digit code sent to your email and choose a strong new password.
        </p>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-[var(--danger-soft)] border border-[var(--danger)]/40 text-xs font-semibold text-[var(--danger)]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 mt-6">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@pharmacy.com"
                className="tc-input pl-10"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">
              6-Digit Verification Code
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                required
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="tc-input pl-10 font-mono tracking-[0.25em] font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">New Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="tc-input pl-10"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Confirm New Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className="tc-input pl-10"
              />
            </div>
          </div>

          <Button type="submit" disabled={submitting} size="lg" className="w-full">
            <CheckCircle2 className="w-4 h-4" />
            {submitting ? 'Updating Password...' : 'Reset Password'}
          </Button>
        </form>

        <div className="mt-6 pt-4 border-t border-line flex items-center justify-between text-xs">
          <Link href="/forgot-password" className="text-brand font-bold hover:underline">
            Resend code
          </Link>
          <Link
            href="/login"
            className="text-ink-2 hover:text-brand font-bold inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Sign In
          </Link>
        </div>
      </Card>
      <SiteCreditFooter compact className="mt-4 border-t-0" />
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-bg" />}>
      <ResetPasswordInner />
    </Suspense>
  );
}
