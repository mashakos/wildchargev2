import { useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import { $waitlistVariantIds, joinWaitlist } from '../../../stores/waitlist';

interface Props {
  label: string;
  submitLabel: string;
  successMessage: string;
}

const KEY = 'restock-list';

/**
 * Restock-list sign-up (replaces the Klaviyo embed). Stored locally only.
 * TODO(klaviyo): subscribe remotely once an account is connected (src/lib/integrations/klaviyo.ts).
 */
export default function RestockSignup({ label, submitLabel, successMessage }: Props) {
  const joined = useStore($waitlistVariantIds).has(KEY);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (joined) {
    return (
      <p role="status" class="font-brand uppercase" style="color:#BDBDBD;font-size:16px;line-height:20px">
        {successMessage}
      </p>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        try {
          joinWaitlist({ variantId: KEY, productHandle: 'all', email });
          setError(null);
        } catch (err) {
          setError((err as Error).message);
        }
      }}
      noValidate
    >
      <label class="visually-hidden" for="restock-email">
        {label}
      </label>
      <input
        id="restock-email"
        type="email"
        name="email"
        autocomplete="email"
        placeholder={label}
        value={email}
        onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
        class="font-brand uppercase"
        style="width:100%;height:48px;border:1px solid #000;border-radius:7px;padding:0 16px;font-size:14px;background:#fff;color:#000"
      />
      <button type="submit" class="font-brand uppercase" style="margin-top:12px;width:100%;height:48px;border:0;border-radius:7px;background:#000;color:#fff;font-size:14px;cursor:pointer">
        {submitLabel}
      </button>
      {error && (
        <p role="alert" class="font-brand uppercase" style="margin-top:12px;color:#ff4c00;font-size:12px">
          {error}
        </p>
      )}
    </form>
  );
}
