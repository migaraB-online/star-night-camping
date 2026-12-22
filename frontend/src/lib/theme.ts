export const themeKey = 'theme';

/** Runs before the page is drawn, so it never flashes in the wrong theme. Follows the device until someone chooses. */
export const themeScript = `try{var t=localStorage.getItem('${themeKey}')}catch(e){}
if(t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.classList.add('dark')`;
