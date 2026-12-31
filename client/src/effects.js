// Floating stars and a sparkle trail for the cursor
const style = document.createElement("style");
style.textContent = `
.star, .spark { position: fixed; pointer-events: none; z-index: 50; color: #f2a93b; text-shadow: 0 0 8px #ffd978; }
.star { bottom: -30px; opacity: .6; animation: float linear infinite; }
.spark { animation: fade .7s ease-out forwards; }
@keyframes float { to { transform: translateY(-110vh) rotate(360deg); } }
@keyframes fade { to { opacity: 0; transform: translateY(16px) scale(.2); } }
`;
document.head.appendChild(style);

function add(className, css) {
  const el = document.createElement("span");
  el.className = className;
  el.textContent = "✦";
  el.style.cssText = css;
  document.body.appendChild(el);
  return el;
}

const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (!calm) {
  for (let i = 0; i < 18; i++) {
    const time = 10 + Math.random() * 12;
    add("star", `left:${Math.random() * 98}vw; font-size:${10 + Math.random() * 14}px; animation-duration:${time}s; animation-delay:-${Math.random() * time}s`);
  }

  let last = 0;
  window.addEventListener("pointermove", e => {
    if (Date.now() - last < 40) return;
    last = Date.now();
    const spark = add("spark", `left:${e.clientX + 6}px; top:${e.clientY + 6}px; font-size:14px`);
    setTimeout(() => spark.remove(), 700);
  });
}