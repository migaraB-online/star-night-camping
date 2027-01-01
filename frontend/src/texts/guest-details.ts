import { defineTexts } from '@star-night/shared';

/** The part of the checkout for people without an account. */
export const guestDetailsTexts = defineTexts(
  {
    account:
      'You can book without an account. For refunds and to follow all your bookings you need one.',
    signIn: 'Sign in',
    register: 'Create an account',

    name: 'Name',
    email: 'Email',
    phone: 'Phone',
    emailHint: 'We send a code to this address to check that it is yours.',
    sendCode: 'Send me a code',

    codeSent:
      'We sent a code to {email}. It works for 10 minutes. If you do not see it, look in your spam folder.',
    code: 'Code from the email',
    codeHint: '6 numbers',
    confirm: 'Confirm my email',
    newCode: 'Send a new code',
    newCodeSent: 'We sent a new code. Only the newest one works.',
    change: 'Change my details',
  },
  {
    account: 'ඔබට ගිණුමක් නැතිව වෙන් කළ හැකිය. මුදල් ආපසු ලබා ගැනීමට සහ ඔබේ සියලු වෙන් කිරීම් බැලීමට ගිණුමක් අවශ්‍යයි.',
    signIn: 'පිවිසෙන්න',
    register: 'ගිණුමක් සාදන්න',

    name: 'නම',
    email: 'ඊමේල්',
    phone: 'දුරකථන අංකය',
    emailHint: 'මෙය ඔබේ ලිපිනයදැයි බැලීමට අපි මෙයට කේතයක් එවන්නෙමු.',
    sendCode: 'මට කේතයක් එවන්න',

    codeSent: 'අපි {email} වෙත කේතයක් එව්වා. එය මිනිත්තු 10ක් වලංගුය. එය නොපෙනේ නම්, ස්පෑම් ෆෝල්ඩරය බලන්න.',
    code: 'ඊමේල් පණිවිඩයේ ඇති කේතය',
    codeHint: 'ඉලක්කම් 6ක්',
    confirm: 'මගේ ඊමේල් ලිපිනය තහවුරු කරන්න',
    newCode: 'නව කේතයක් එවන්න',
    newCodeSent: 'අපි නව කේතයක් එව්වා. අලුත්ම කේතය පමණක් ක්‍රියා කරයි.',
    change: 'මගේ තොරතුරු වෙනස් කරන්න',
  },
);
