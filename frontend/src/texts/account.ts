import { defineTexts } from '@star-night/shared';

/** Sign in, register, the pages behind email links, and the account page. */
export const accountTexts = defineTexts(
  {
    wait: 'Please wait',
    loading: 'Loading',
    noAccess: 'No access',
    noAccessText: 'Your account cannot open this page.',
    unavailable: 'Not available',
    unavailableText: 'Please try again in a moment.',

    name: 'Name',
    email: 'Email',
    password: 'Password',
    newPassword: 'New password',
    passwordHint: 'At least 8 characters with a letter, a number and a symbol.',

    signIn: 'Sign in',
    newHere: 'New here?',
    register: 'Create an account',
    haveAccount: 'Already have an account?',

    forgot: 'Forgot your password?',
    forgotText: 'Enter your email and we will send you a link to choose a new one.',
    sendLink: 'Send the link',
    backToSignIn: 'Back to sign in',
    checkEmail: 'Check your email',
    linkSent:
      'If there is an account for {email}, we have sent a link to choose a new password. It works for 1 hour. If you do not see it, look in your spam folder.',

    choosePassword: 'Choose a new password',
    savePassword: 'Save the password',
    newLink: 'Send me a new link',
    passwordChanged: 'Password changed',
    passwordChangedText:
      'You are signed out on all devices. Please sign in with your new password.',

    confirmEmail: 'Confirm your email',
    noConnection: 'We could not reach the website. Please try again in a moment.',
    signInFirst: 'Please sign in first. Then you come back here to confirm your email.',
    isYourEmail: 'Is {email} your email? We will send your booking messages there.',
    confirm: 'Yes, confirm it',
    emailConfirmed: 'Email confirmed',
    emailConfirmedText: 'Thank you. We will send your booking messages to {email}.',
    goToAccount: 'Go to your account',
    resend: 'Send a new link',
    resent: 'We sent a new link. If you do not see it, look in your spam folder.',

    account: 'Your account',
    pleaseConfirm:
      'Please confirm your email so your booking messages reach you. We sent you a link when you registered.',
  },
  {
    wait: 'රැඳී සිටින්න',
    loading: 'පූරණය වෙමින් පවතී',
    noAccess: 'ප්‍රවේශය නැත',
    noAccessText: 'ඔබේ ගිණුමට මෙම පිටුව විවෘත කළ නොහැක.',
    unavailable: 'දැනට ලබා ගත නොහැක',
    unavailableText: 'මොහොතකින් නැවත උත්සාහ කරන්න.',

    name: 'නම',
    email: 'ඊමේල්',
    password: 'මුරපදය',
    newPassword: 'නව මුරපදය',
    passwordHint: 'අකුරක්, ඉලක්කමක් සහ සංකේතයක් සමඟ අවම වශයෙන් අක්ෂර 8ක්.',

    signIn: 'පිවිසෙන්න',
    newHere: 'මෙහි අලුත්ද?',
    register: 'ගිණුමක් සාදන්න',
    haveAccount: 'දැනටමත් ගිණුමක් තිබේද?',

    forgot: 'මුරපදය අමතකද?',
    forgotText: 'ඔබේ ඊමේල් ලිපිනය ඇතුළත් කරන්න. නව මුරපදයක් තේරීමට අපි සබැඳියක් එවන්නෙමු.',
    sendLink: 'සබැඳිය එවන්න',
    backToSignIn: 'පිවිසුම් පිටුවට ආපසු යන්න',
    checkEmail: 'ඔබේ ඊමේල් බලන්න',
    linkSent:
      '{email} සඳහා ගිණුමක් තිබේ නම්, නව මුරපදයක් තේරීමට අපි සබැඳියක් එවා ඇත. එය පැයක් වලංගුය. එය නොපෙනේ නම්, ස්පෑම් ෆෝල්ඩරය බලන්න.',

    choosePassword: 'නව මුරපදයක් තෝරන්න',
    savePassword: 'මුරපදය සුරකින්න',
    newLink: 'මට නව සබැඳියක් එවන්න',
    passwordChanged: 'මුරපදය වෙනස් කළා',
    passwordChangedText: 'ඔබ සියලුම උපාංගවලින් ඉවත් කර ඇත. ඔබේ නව මුරපදයෙන් පිවිසෙන්න.',

    confirmEmail: 'ඔබේ ඊමේල් ලිපිනය තහවුරු කරන්න',
    noConnection: 'වෙබ් අඩවියට සම්බන්ධ විය නොහැකි විය. මොහොතකින් නැවත උත්සාහ කරන්න.',
    signInFirst: 'පළමුව පිවිසෙන්න. ඉන්පසු ඔබේ ඊමේල් ලිපිනය තහවුරු කිරීමට ඔබ නැවත මෙහි පැමිණේ.',
    isYourEmail: '{email} ඔබේ ඊමේල් ලිපිනයද? වෙන් කිරීම් පිළිබඳ පණිවිඩ අපි එයට එවන්නෙමු.',
    confirm: 'ඔව්, තහවුරු කරන්න',
    emailConfirmed: 'ඊමේල් ලිපිනය තහවුරු කළා',
    emailConfirmedText: 'ස්තූතියි. වෙන් කිරීම් පිළිබඳ පණිවිඩ අපි {email} වෙත එවන්නෙමු.',
    goToAccount: 'ඔබේ ගිණුමට යන්න',
    resend: 'නව සබැඳියක් එවන්න',
    resent: 'අපි නව සබැඳියක් එව්වා. එය නොපෙනේ නම්, ස්පෑම් ෆෝල්ඩරය බලන්න.',

    account: 'ඔබේ ගිණුම',
    pleaseConfirm:
      'වෙන් කිරීම් පිළිබඳ පණිවිඩ ඔබට ලැබීමට ඔබේ ඊමේල් ලිපිනය තහවුරු කරන්න. ඔබ ලියාපදිංචි වූ විට අපි ඔබට සබැඳියක් එව්වා.',
  },
);
