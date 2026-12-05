// Opt-in browser-only records are scoped by the verified account when auth is enabled.
export const accountMode = document.documentElement.dataset.kaiAuth === 'required';
const keyFor = key => accountMode ? `kai-account:${globalThis.kaiAccountScope || 'unavailable'}:${key}` : key;
export const localRecords = {
 getItem(key){return localStorage.getItem(keyFor(key));},
 setItem(key,value){localStorage.setItem(keyFor(key),value);},
 removeItem(key){localStorage.removeItem(keyFor(key));}
};
