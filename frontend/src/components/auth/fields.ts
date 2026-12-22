import type { FormField } from '@/components/form/simple-form';

export const emailField: FormField = {
  name: 'email',
  label: 'Email',
  type: 'email',
  autoComplete: 'email',
};

export const newPasswordField: FormField = {
  name: 'password',
  label: 'Password',
  type: 'password',
  autoComplete: 'new-password',
  hint: 'At least 8 characters with a letter, a number and a symbol.',
};
