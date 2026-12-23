import { TEXT } from './i18n-data.js?v=1223225309';
export const LANGS = { ko: '한국어', en: 'English', ja: '日本語', 'zh-Hans': '简体中文', 'zh-Hant': '繁體中文', es: 'Español', 'pt-BR': 'Português', fr: 'Français', de: 'Deutsch', id: 'Indonesia' };
const latin = "Fredoka, 'Trebuchet MS', sans-serif";
export const FONT = { ko: "Jua, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif", ja: "'Zen Maru Gothic', 'Hiragino Maru Gothic ProN', 'Yu Gothic UI', sans-serif", 'zh-Hans': "Fredoka, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif", 'zh-Hant': "Fredoka, 'PingFang TC', 'Microsoft JhengHei', 'Noto Sans CJK TC', sans-serif", en: latin, es: latin, 'pt-BR': latin, fr: latin, de: latin, id: latin };
const WEB = { ko: 'Jua', ja: 'Zen+Maru+Gothic:wght@700' };
let cur = 'ko';
export function detect() { // 기기 언어. 없으면 영어
  for (const l of navigator.languages || [navigator.language || 'en']) {
    const s = l.toLowerCase();
    if (s.startsWith('zh')) return /hant|tw|hk|mo/.test(s) ? 'zh-Hant' : 'zh-Hans';
    if (s.startsWith('pt')) return 'pt-BR';
    const k = s.startsWith('in') ? 'id' : s.slice(0, 2);
    if (TEXT[k]) return k;
  }
  return 'en';
}
export function setLang(l) { cur = TEXT[l] ? l : 'en'; document.documentElement.lang = cur; document.title = t('title');
  document.body.style.setProperty('--font', FONT[cur]); document.body.classList.toggle('bold', cur !== 'ko'); // Jua 는 한 가지 굵기뿐
  if (!document.getElementById('wf-' + cur)) { // 그 언어 글꼴만 받는다
    const l = document.createElement('link'); l.id = 'wf-' + cur; l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${WEB[cur] || 'Fredoka:wght@600'}&display=swap`; document.head.appendChild(l);
  }
}
export const lang = () => cur;
export function t(k, v = {}) {
  const s = TEXT[cur]?.[k] ?? TEXT.en[k] ?? k;
  return s.replace(/\{(\w+)\}/g, (m, n) => v[n] ?? m);
}
