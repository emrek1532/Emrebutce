// Ödeme işaretlenince ekrandan kısa bir konfeti geçer; hareket istemeyen kullanıcıda çalışmaz
const COLORS = ['#bdf24e', '#8b7bff', '#38bdf8', '#fbbf24', '#f472b6'];

export function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div');
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:fixed;inset:0;z-index:80;pointer-events:none;overflow:hidden';
  for (let i = 0; i < 36; i++) {
    const p = document.createElement('i');
    const size = 6 + Math.random() * 6;
    p.style.cssText = `position:absolute;left:50%;top:45%;width:${size}px;height:${size * 0.6}px;border-radius:2px;background:${COLORS[i % COLORS.length]}`;
    const angle = Math.random() * Math.PI * 2;
    const reach = 90 + Math.random() * 150;
    const x = Math.cos(angle) * reach;
    const y = Math.sin(angle) * reach - 80;
    const turn = Math.random() * 720 - 360;
    p.animate(
      [
        { transform: 'translate(0,0) scale(0.4)', opacity: 1 },
        { transform: `translate(${x}px,${y}px) rotate(${turn / 2}deg)`, opacity: 1, offset: 0.45, easing: 'ease-in' },
        { transform: `translate(${x * 1.15}px,${y + 260}px) rotate(${turn}deg)`, opacity: 0 }
      ],
      { duration: 1100 + Math.random() * 400, easing: 'cubic-bezier(0.15,0.8,0.4,1)', fill: 'forwards' }
    );
    box.append(p);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 1600);
}
