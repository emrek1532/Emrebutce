// Telefon klavyesi açılınca görünen alan küçülür ama bazı tarayıcılar (iPhone) sayfaya bunu bildirmez.
// Gerçek görünen alan CSS'e yazılır; açılan pencereler (.overlay) klavyenin üstünde kalan yere sığar.
const reveal = (el: HTMLElement) => {
  // Alttaki yapışık Kaydet düğmesi alanı örtmesin: alan, kaydırılan pencerenin üst yarısına alınır
  const box = el.closest('.overlay')?.querySelector<HTMLElement>('.overflow-y-auto');
  if (!box?.contains(el)) return el.scrollIntoView({ block: 'center' });
  box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 3;
};

export function trackViewport() {
  const vv = window.visualViewport;
  const root = document.documentElement;
  if (!vv) return;
  let full = 0;
  let width = 0;
  const update = () => {
    // Sayfa parmakla büyütülmüşse karışma
    if (vv.scale > 1.05) return;
    if (vv.width !== width) {
      width = vv.width;
      full = 0;
    }
    full = Math.max(full, vv.height);
    root.style.setProperty('--vvh', `${vv.height}px`);
    root.style.setProperty('--vvt', `${vv.offsetTop}px`);
    const el = document.activeElement;
    const typing = el instanceof HTMLElement && el.matches('input, textarea') && full - vv.height > 120;
    const opened = typing && !root.classList.contains('kb-open');
    root.classList.toggle('kb-open', typing);
    // Yazılan alan klavyenin arkasında kalmasın
    if (opened) setTimeout(() => reveal(el), 50);
  };
  vv.addEventListener('resize', update);
  vv.addEventListener('scroll', update);
  document.addEventListener('focusin', (e) => {
    const el = e.target;
    if (root.classList.contains('kb-open') && el instanceof HTMLElement && el.matches('input, textarea')) setTimeout(() => reveal(el), 50);
  });
  update();
}

// Dokunmatik telefon/tablet: tutar uygulamanın kendi tuşlarıyla yazılır, sistem klavyesi açılmaz
export const isTouch = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
