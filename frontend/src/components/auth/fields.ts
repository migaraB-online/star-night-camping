import type { FormField } from '@/components/form/simple-form';
import { useText } from '@/lib/language';
import { accountTexts } from '@/texts/account';

/** The form fields that several pages share, in the language of the visitor. */
export function useAuthFields() {
  const t = useText(accountTexts);
  const nameField: FormField = {
    name: 'name',
    label: t('name'),
    type: 'text',
    autoComplete: 'name',
  };
  const emailField: FormField = {
    name: 'email',
    label: t('email'),
    type: 'email',
    autoComplete: 'email',
  };
  const passwordField: FormField = {
    name: 'password',
    label: t('password'),
    type: 'password',
    autoComplete: 'current-password',
  };
  const newPasswordField: FormField = {
    ...passwordField,
    autoComplete: 'new-password',
    hint: t('passwordHint'),
  };
  return { nameField, emailField, passwordField, newPasswordField };
}
