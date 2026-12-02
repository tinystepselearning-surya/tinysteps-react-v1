// @ts-nocheck
import React from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { trackEvent, captureAnalyticsInteraction } from '../../lib/analytics';
import { useMeasuredFormStart } from '../../lib/useMeasuredFormStart';
import { buildLeadAttributionPayload, trackGenerateLead, trackLeadFormStart, trackLeadFormSubmit } from '../../lib/conversionTracking';
import { useAuthStore } from '../../store/useAuthStore';

const schema = z.object({
  parentName: z.string().min(2, 'Please enter your name'),
  childAge: z
    .preprocess((v) => Number(v), z.number().min(3, 'Min age 3').max(12, 'Max age 12')),
  email: z.string().email('Enter a valid email'),
  phone: z.string().min(10, 'Enter 10-digit number'),
});

type FormData = z.infer<typeof schema>;

export default function TrialForm({ compact = false, context = 'trial_form' }: { compact?: boolean; context?: string }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isSubmitSuccessful },
    reset,
  } = useForm<FormData>({ resolver: zodResolver(schema) });
  const { user } = useAuthStore();

  const trackFormStartOnce = useMeasuredFormStart(() => {
    trackLeadFormStart({
      form_name: 'trial_form',
      source_context: context,
    });
  });

  const onSubmit = async (data: FormData, mayMeasure: () => boolean) => {
    try {
      // store a simple Firestore record via callable (reuse newsletter if needed or extend later)
      const { getFunctions, httpsCallable } = await import('firebase/functions');
      const { app } = await import('../../lib/firebaseConfig');
      const functions = getFunctions(app, 'asia-south1');
      const submitLead = httpsCallable(functions as any, 'subscribeNewsletter');
      await submitLead({
        email: data.email,
        parentName: data.parentName,
        phone: data.phone,
        childAge: data.childAge,
        source: 'trial',
        ...buildLeadAttributionPayload(),
      });
      if (mayMeasure()) trackEvent('trial_form_submit', { context });
      if (mayMeasure()) trackLeadFormSubmit({
        form_name: 'trial_form',
        source_context: context,
      });
      if (mayMeasure()) trackGenerateLead({
        form_name: 'trial_form',
        source_context: context,
        lead_channel: 'trial_form',
        lead_type: 'parent_trial_request',
      });
      reset();
    } catch (e) {
      // swallow for now; UI shows generic state
    }
  };

  return (
    <form data-clarity-mask="true" onSubmit={event => {
      const mayMeasure = captureAnalyticsInteraction();
      trackFormStartOnce();
      void handleSubmit(data => onSubmit(data, mayMeasure))(event);
    }} onChangeCapture={trackFormStartOnce} className="space-y-3">
      <div>
        <input className="interactive-input" placeholder="Parent name" {...register('parentName')} />
        {errors.parentName && <p className="mt-1 text-xs text-red-600">{errors.parentName.message as any}</p>}
      </div>
      <div>
        <input className="interactive-input" type="number" placeholder="Child age (3–12)" {...register('childAge')} />
        {errors.childAge && <p className="mt-1 text-xs text-red-600">{errors.childAge.message as any}</p>}
      </div>
      <div>
        <input className="interactive-input" type="email" placeholder="Email" {...register('email')} />
        {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message as any}</p>}
      </div>
      <div>
        <input className="interactive-input" type="tel" placeholder="Phone" {...register('phone')} />
        {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone.message as any}</p>}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button aria-label="Book Free 35-Minute Demo" className="w-full rounded-2xl bg-gradient-to-r from-primary-500 to-secondary-500 px-4 py-3 text-sm font-semibold text-white sm:flex-1" disabled={isSubmitting}>
          {isSubmitting ? 'Booking…' : 'Book Free 35-Minute Demo'}
        </button>
        {!user && (
          <a
            href="https://wa.me/919618398383"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-center text-sm font-semibold text-gray-800 sm:flex-1"
          >
            Chat on WhatsApp - opens new window
          </a>
        )}
      </div>
      {isSubmitSuccessful && <p className="text-xs text-green-600">We’ve received your request. We’ll contact you by email shortly.</p>}
    </form>
  );
}