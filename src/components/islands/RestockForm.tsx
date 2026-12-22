import { useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import { $waitlistVariantIds, joinWaitlist } from '../../stores/waitlist';
import type { FormConfig } from '../../lib/schemas/content';

interface Props {
  variantId: string;
  productHandle: string;
  form: FormConfig;
}

/** Back-in-stock sign-up. Stored locally (nanostores + localStorage); no remote submission. */
export default function RestockForm({ variantId, productHandle, form }: Props) {
  const joined = useStore($waitlistVariantIds).has(variantId);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (joined) {
    return (
      <p class="rounded-xl bg-cloud p-4 text-sm" role="status">
        {form.successMessage}
      </p>
    );
  }

  const submit = (e: Event) => {
    e.preventDefault();
    try {
      joinWaitlist({ variantId, productHandle, email });
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const id = `restock-${variantId}`;
  return (
    <form class="space-y-3 rounded-xl border border-line p-5" onSubmit={submit} noValidate>
      <h3 class="text-xl">{form.heading}</h3>
      {form.body && <p class="text-sm text-graphite">{form.body}</p>}
      <label for={id} class="block text-sm font-bold">
        {form.emailLabel}
      </label>
      <input
        id={id}
        type="email"
        required
        autocomplete="email"
        value={email}
        onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
        class="w-full rounded-full border border-line px-4 py-3"
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && (
        <p id={`${id}-error`} class="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <button type="submit" class="btn-primary w-full">
        {form.submitLabel}
      </button>
      {form.consentText && <p class="text-xs text-mist">{form.consentText}</p>}
    </form>
  );
}
