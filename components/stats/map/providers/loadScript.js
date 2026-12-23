/** Adds a script once its global callback is set, and answers when that is called. */
export default function loadScript({ src, callback, attributes = {}, onLoad = null, timeoutMs = 15000 }) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const fail = (why) => { clearTimeout(timer); script.remove(); reject(new Error(why)); };
    const timer = setTimeout(() => fail('timed out'), timeoutMs);
    window[callback] = () => { clearTimeout(timer); resolve(); };
    Object.entries(attributes).forEach(([k, v]) => script.setAttribute(k, v));
    script.async = true;
    script.onerror = () => fail('blocked or offline');
    script.onload = onLoad;
    script.src = src;
    document.head.appendChild(script);
  });
}
