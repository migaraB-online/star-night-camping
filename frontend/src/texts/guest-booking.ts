import { defineTexts } from '@star-night/shared';

/** The page behind the private link of a booking without an account. */
export const guestBookingTexts = defineTexts(
  {
    title: 'Your booking',
    loading: 'Loading',
    failed: 'We could not open your booking. Please try again in a moment.',
    tryAgain: 'Try again',

    number: 'Booking number',
    bookedBy: 'Booked by',
    PENDING_BANK_TRANSFER: 'Waiting for your payment',
    PENDING_CASH: 'Waiting for us to confirm',
    PAYMENT_UPLOADED: 'We are checking your payment slip',
    CONFIRMED: 'Confirmed',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
    EXPIRED: 'Expired',
    holdUntil: 'We keep this booking for you until {date}.',
    cashText: 'You pay in cash at the location.',
    expiredText: 'The time to pay is over, so your dates are free for others again.',

    items: 'What you booked',
    times: '{qty} × {name}',
    from: 'From {date}',
    until: 'Until {date}',
    total: 'Total',
    deposit: 'Deposit, which you get back',
    toPay: 'Full amount with the deposit',

    account:
      'For refunds and to follow all your bookings you need an account. Use the same email address and confirm it, and this booking will be there.',
    register: 'Create an account',

    linkEnded: 'This link does not work any more. You can ask for a new one here.',
    askText:
      'Open the link in your booking email to see your booking. If you cannot find it, we can send you a new one.',
    email: 'Email you booked with',
    sendLink: 'Send me a new link',
    linkSent:
      'If this booking number and email belong together, we have sent a new link to {email}. If you do not see it, look in your spam folder.',
  },
  {
    title: 'ඔබේ වෙන් කිරීම',
    loading: 'පූරණය වෙමින් පවතී',
    failed: 'ඔබේ වෙන් කිරීම විවෘත කිරීමට නොහැකි විය. මොහොතකින් නැවත උත්සාහ කරන්න.',
    tryAgain: 'නැවත උත්සාහ කරන්න',

    number: 'වෙන් කිරීමේ අංකය',
    bookedBy: 'වෙන් කළේ',
    PENDING_BANK_TRANSFER: 'ඔබේ ගෙවීම ලැබෙන තෙක් සිටී',
    PENDING_CASH: 'අප තහවුරු කරන තෙක් සිටී',
    PAYMENT_UPLOADED: 'අපි ඔබේ ගෙවීම් පත්‍රිකාව පරීක්ෂා කරමින් සිටිමු',
    CONFIRMED: 'තහවුරු කර ඇත',
    COMPLETED: 'අවසන්',
    CANCELLED: 'අවලංගු කර ඇත',
    EXPIRED: 'කල් ඉකුත් වී ඇත',
    holdUntil: '{date} දක්වා අපි මෙය ඔබ වෙනුවෙන් තබා ගනිමු.',
    cashText: 'ඔබ ස්ථානයේදී මුදලින් ගෙවයි.',
    expiredText: 'ගෙවීමට තිබූ කාලය අවසන්. එබැවින් එම දින වෙනත් අයට වෙන් කළ හැකිය.',

    items: 'ඔබ වෙන් කළ දේ',
    from: '{date} සිට',
    until: '{date} දක්වා',
    total: 'එකතුව',
    deposit: 'තැන්පතුව (ඔබට ආපසු ලැබේ)',
    toPay: 'තැන්පතුව සමඟ සම්පූර්ණ මුදල',

    account:
      'මුදල් ආපසු ලබා ගැනීමට සහ ඔබේ සියලු වෙන් කිරීම් බැලීමට ගිණුමක් අවශ්‍යයි. එම ඊමේල් ලිපිනයම යොදා එය තහවුරු කරන්න. එවිට මෙම වෙන් කිරීම එහි පෙනේ.',
    register: 'ගිණුමක් සාදන්න',

    linkEnded: 'මෙම සබැඳිය තවදුරටත් ක්‍රියා නොකරයි. ඔබට මෙතැනින් නව එකක් ඉල්ලිය හැකිය.',
    askText:
      'ඔබේ වෙන් කිරීම බැලීමට, අප එවූ ඊමේල් පණිවිඩයේ ඇති සබැඳිය විවෘත කරන්න. එය සොයාගත නොහැකි නම්, අපට නව එකක් එවිය හැකිය.',
    email: 'වෙන් කිරීමට යෙදූ ඊමේල් ලිපිනය',
    sendLink: 'මට නව සබැඳියක් එවන්න',
    linkSent:
      'මෙම වෙන් කිරීමේ අංකය සහ ඊමේල් ලිපිනය ගැළපේ නම්, අපි {email} වෙත නව සබැඳියක් එවා ඇත. එය නොපෙනේ නම්, ස්පෑම් ෆෝල්ඩරය බලන්න.',
  },
);
