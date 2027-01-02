import type { Language } from './language.js';

/**
 * Sinhala for messages from our checks and from the API. The English message is the key, so the
 * API does not have to know the language. Write {0} and {1} for the numbers in it.
 */
const SINHALA = new Map(
  Object.entries({
    // Checks in the forms
    'Enter a name': 'නමක් ඇතුළත් කරන්න',
    'Enter a valid email address': 'වලංගු ඊමේල් ලිපිනයක් ඇතුළත් කරන්න',
    'Enter your password': 'ඔබේ මුරපදය ඇතුළත් කරන්න',
    'Enter a valid phone number, such as 077 123 4567':
      '077 123 4567 වැනි වලංගු දුරකථන අංකයක් ඇතුළත් කරන්න',
    'Use at least {0} characters': 'අවම වශයෙන් අක්ෂර {0}ක් යොදන්න',
    'Use at most {0} characters': 'උපරිම වශයෙන් අක්ෂර {0}ක් යොදන්න',
    'Add a letter': 'අකුරක් එක් කරන්න',
    'Add a number': 'ඉලක්කමක් එක් කරන්න',
    'Add a symbol, such as ! or ?': '! හෝ ? වැනි සංකේතයක් එක් කරන්න',
    'Enter the 6 numbers from the email': 'ඊමේල් පණිවිඩයේ ඇති ඉලක්කම් 6 ඇතුළත් කරන්න',
    'Enter your booking number': 'ඔබේ වෙන් කිරීමේ අංකය ඇතුළත් කරන්න',

    // Answers of the API
    'Something went wrong. Please try again.': 'යම් දෝෂයක් සිදු විය. නැවත උත්සාහ කරන්න.',
    'Please check the values you entered': 'ඔබ ඇතුළත් කළ තොරතුරු පරීක්ෂා කරන්න',
    'Please sign in': 'කරුණාකර පිවිසෙන්න',
    'Please sign in again': 'කරුණාකර නැවත පිවිසෙන්න',
    'The email or password is not correct': 'ඊමේල් ලිපිනය හෝ මුරපදය නිවැරදි නැත',
    'This account is disabled. Please contact us.': 'මෙම ගිණුම අක්‍රිය කර ඇත. කරුණාකර අප හා සම්බන්ධ වන්න.',
    'There is already an account with this email. Please sign in.':
      'මෙම ඊමේල් ලිපිනයෙන් දැනටමත් ගිණුමක් ඇත. කරුණාකර පිවිසෙන්න.',
    'Too many attempts. Please try again in {0} seconds.':
      'උත්සාහයන් වැඩියි. තත්පර {0}කින් නැවත උත්සාහ කරන්න.',
    'Too many attempts. Please try again in {0} minutes.':
      'උත්සාහයන් වැඩියි. මිනිත්තු {0}කින් නැවත උත්සාහ කරන්න.',
    'This link has expired or was already used. Please ask for a new one.':
      'මෙම සබැඳිය කල් ඉකුත් වී ඇත, නැතහොත් දැනටමත් භාවිත කර ඇත. නව සබැඳියක් ඉල්ලන්න.',
    'We already sent a few emails. Please check your spam folder, or try again in {0} minutes.':
      'අපි දැනටමත් ඊමේල් කිහිපයක් එව්වා. ඔබේ ස්පෑම් ෆෝල්ඩරය බලන්න, නැතහොත් මිනිත්තු {0}කින් නැවත උත්සාහ කරන්න.',
    'We already sent a few codes. Please check your spam folder, or try again in {0} minutes.':
      'අපි දැනටමත් කේත කිහිපයක් එව්වා. ඔබේ ස්පෑම් ෆෝල්ඩරය බලන්න, නැතහොත් මිනිත්තු {0}කින් නැවත උත්සාහ කරන්න.',
    'This code is not correct. Please check the email.':
      'මෙම කේතය නිවැරදි නැත. කරුණාකර ඊමේල් පණිවිඩය බලන්න.',
    'This code does not work any more. Please ask for a new one.':
      'මෙම කේතය තවදුරටත් ක්‍රියා නොකරයි. කරුණාකර නව කේතයක් ඉල්ලන්න.',
    'Please confirm your email again with a new code.':
      'කරුණාකර නව කේතයකින් ඔබේ ඊමේල් ලිපිනය නැවත තහවුරු කරන්න.',
    'The email could not be sent. Please try again later.':
      'ඊමේල් පණිවිඩය යැවීමට නොහැකි විය. පසුව නැවත උත්සාහ කරන්න.',
  }),
);

/** Gives a message in this language, or the same message when there is no Sinhala for it. */
export function translateMessage(message: string, language: Language): string {
  if (language === 'en') return message;
  const exact = SINHALA.get(message);
  if (exact) return exact;
  const numbers: string[] = [];
  const key = message.replace(/\d+/g, (number) => `{${numbers.push(number) - 1}}`);
  return (
    SINHALA.get(key)?.replace(/\{(\d)\}/g, (part, index) => numbers[Number(index)] ?? part) ??
    message
  );
}
