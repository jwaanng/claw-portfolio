// Cloudflare Turnstile: a quiet "are you a person?" check before Supabase makes a guest account,
// so scripts can't mass-create accounts. Only used when VITE_TURNSTILE_SITE_KEY is set (in Vercel);
// without it, sign-in works exactly as before. Turn on the matching check in
// Supabase > Authentication > Attack Protection only after the site key is live.
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;
export const captchaOn = !!SITE_KEY;

let loading = null;
function loadScript() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!loading) {
    loading = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.onload = () => res(window.turnstile);
      s.onerror = () => { loading = null; rej(new Error('captcha script blocked')); };
      document.head.appendChild(s);
    });
  }
  return loading;
}

// returns a one-time pass token (or undefined when Turnstile isn't set up)
export async function getCaptchaToken() {
  if (!captchaOn) return undefined;
  const ts = await loadScript();
  const box = document.createElement('div');
  box.className = 'captcha-box'; // only shows up if Cloudflare needs the visitor to click something
  document.body.appendChild(box);
  try {
    return await new Promise((res, rej) => {
      const timer = setTimeout(() => rej(new Error('captcha timed out')), 30000);
      ts.render(box, {
        sitekey: SITE_KEY,
        appearance: 'interaction-only',
        callback: (token) => { clearTimeout(timer); res(token); },
        'error-callback': () => { clearTimeout(timer); rej(new Error('captcha failed')); },
      });
    });
  } finally {
    setTimeout(() => box.remove(), 0);
  }
}
