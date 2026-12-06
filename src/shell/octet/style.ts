/** Feuille d'Octet : injectée une seule fois, aucune dépendance. Couleurs AAA : jetons Alphabette UI, sinon valeurs de repli. */
export const CSS_OCTET = `
.ab-octet{--o-fond:var(--abui-surface,#fff);--o-encre:var(--abui-encre,#0b1020);--o-doux:var(--abui-doux,#3b4256);--o-trait:var(--abui-trait,#6b7186);--o-accent:var(--abui-accent,#2b2bd9);--o-sur:var(--abui-sur-accent,#fff);--o-focus:var(--abui-focus,#b34700);--o-cible:var(--abui-cible,48px);position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:900;display:flex;flex-direction:column;align-items:flex-start;gap:8px;max-width:calc(100vw / var(--ab-zoom,1) - 24px);font-family:var(--abui-police,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif);font-size:1rem;line-height:1.5;color:var(--o-encre)}
html[data-ab-theme='nuit'] .ab-octet{--o-fond:var(--abui-surface,#15151c);--o-encre:var(--abui-encre,#f6f6fb);--o-doux:var(--abui-doux,#c6c9d8);--o-trait:var(--abui-trait,#8a8fa6);--o-accent:var(--abui-accent,#aab4ff);--o-sur:var(--abui-sur-accent,#0a0a0d);--o-focus:var(--abui-focus,#ffd166)}
.ab-octet *{box-sizing:border-box}
.ab-octet[hidden],.ab-octet [hidden]{display:none!important}
.ab-octet__bouton{display:inline-flex;align-items:center;justify-content:center;width:max(var(--o-cible),52px);height:max(var(--o-cible),52px);padding:0;border-radius:999px;border:3px solid var(--o-trait);background:var(--o-fond);cursor:pointer;overflow:hidden}
.ab-octet__bouton img{display:block;width:34px;height:34px;object-fit:cover;border-radius:999px}
.ab-octet__bouton[aria-expanded='true']{border-color:var(--o-accent)}
.ab-octet[data-etat='pause'] .ab-octet__bouton{border-style:dashed}
.ab-octet button:focus-visible,.ab-octet a:focus-visible,.ab-octet summary:focus-visible{outline:3px solid var(--o-focus);outline-offset:3px;box-shadow:0 0 0 6px var(--o-fond)}
.ab-octet__bulle,.ab-octet__panneau{width:min(22rem,calc(100vw / var(--ab-zoom,1) - 24px));max-height:min(calc(70vh / var(--ab-zoom,1)),32rem);overflow:auto;padding:14px;background:var(--o-fond);color:var(--o-encre);border:3px solid var(--o-trait);border-radius:18px;box-shadow:0 6px 24px rgba(0,0,0,.28)}
.ab-octet h2,.ab-octet h3{margin:0 0 6px;font-size:1.1rem;line-height:1.3;color:var(--o-encre)}
.ab-octet h2:focus{outline:none}
.ab-octet p{margin:0 0 10px;color:var(--o-encre)}
.ab-octet__doux{color:var(--o-doux)}
.ab-octet__rang{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.ab-octet__btn{display:inline-flex;align-items:center;justify-content:center;gap:.4em;min-height:var(--o-cible);padding:.4em 1em;border-radius:14px;border:2px solid var(--o-accent);background:var(--o-accent);color:var(--o-sur);font:inherit;font-weight:800;line-height:1.2;cursor:pointer;text-decoration:none}
.ab-octet__btn--2{background:var(--o-fond);color:var(--o-encre);border-color:var(--o-trait)}
.ab-octet__liste{display:grid;gap:8px;margin:0 0 10px;padding:0;list-style:none}
.ab-octet__liste .ab-octet__btn{width:100%;justify-content:flex-start;text-align:left}
.ab-octet details{margin:0 0 10px}
.ab-octet summary{cursor:pointer;min-height:var(--o-cible);display:flex;align-items:center;font-weight:800}
.ab-octet__pied{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;padding-top:10px;border-top:2px solid var(--o-trait)}
.ab-octet__lien{color:var(--o-accent);font-weight:800;text-decoration:underline;text-underline-offset:3px}
@media print{.ab-octet{display:none!important}}
@media (forced-colors:active){.ab-octet__bouton,.ab-octet__btn,.ab-octet__bulle,.ab-octet__panneau{border-color:ButtonText}}
`;
