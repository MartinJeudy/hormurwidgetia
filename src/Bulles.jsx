import React from 'react';

// Bulles de la recherche IA : le même dessin que sur hormur.com
// (components/illustrations/IllustrationRecherche.vue). États, en classes :
// hb-entre (arrivée), hb-cherche (points qui sautent pendant la recherche).

const AVANT = 'M-12.5-12.5H12.5A4.5 4.5 0 0 1 17-8V8A4.5 4.5 0 0 1 12.5 12.5H-3.5L-12.8 19.5-10 12.5H-12.5A4.5 4.5 0 0 1-17 8V-8A4.5 4.5 0 0 1-12.5-12.5Z';
const ARRIERE = 'M-9.5-9.5H9.5A3.5 3.5 0 0 1 13-6V6A3.5 3.5 0 0 1 9.5 9.5H8L10.6 15 3 9.5H-9.5A3.5 3.5 0 0 1-13 6V-6A3.5 3.5 0 0 1-9.5-9.5Z';

const Bulles = ({ id, className = '' }) => {
  const key = (name) => `hb-${id}-${name}`;
  const fill = (name) => `url(#${key(name)})`;

  return (
    <svg className={`hb ${className}`} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={key('ombre')} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#1A1530" stopOpacity=".28" />
          <stop offset="1" stopColor="#1A1530" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={key('avant')} x1="-17" y1="-12.5" x2="17" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFA791" />
          <stop offset=".55" stopColor="#F07A6A" />
          <stop offset="1" stopColor="#DC5B49" />
        </linearGradient>
        <radialGradient id={key('bord')} cx=".4" cy=".35" r=".8">
          <stop offset=".58" stopColor="#B8463A" stopOpacity="0" />
          <stop offset="1" stopColor="#B8463A" stopOpacity=".3" />
        </radialGradient>
        <linearGradient id={key('arriere')} x1="-13" y1="-9.5" x2="13" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#EAEAFB" />
          <stop offset=".55" stopColor="#BCBCE8" />
          <stop offset="1" stopColor="#9090CF" />
        </linearGradient>
      </defs>
      <g className="hb-arrivee">
        <ellipse cx="30" cy="57.4" rx="17" ry="2.6" fill={fill('ombre')} />
        <g transform="translate(38.5 21.5) rotate(9)">
          <g className="hb-arriere">
            <path d={ARRIERE} transform="translate(.7 1.1)" fill="#2A2342" opacity=".12" />
            <path d={ARRIERE} fill={fill('arriere')} />
            <path d="M-9.4-8.6H8.6" stroke="#FFFFFF" strokeWidth=".7" strokeLinecap="round" opacity=".6" />
            <ellipse cx="-6.6" cy="-4.8" rx="3.3" ry="1.2" transform="rotate(-8 -6.6 -4.8)" fill="#FFFFFF" opacity=".32" />
          </g>
        </g>
        <g transform="translate(27.5 35.5) rotate(-8)">
          <path d={AVANT} transform="translate(.9 1.4)" fill="#2A2342" opacity=".16" />
          <path d={AVANT} fill={fill('avant')} />
          <path d={AVANT} fill={fill('bord')} />
          <path d="M-12-11.6H11.4" stroke="#FFC4B4" strokeWidth=".9" strokeLinecap="round" opacity=".8" />
          <ellipse cx="-9.6" cy="-6.6" rx="4.4" ry="1.6" transform="rotate(-10 -9.6 -6.6)" fill="#FFFFFF" opacity=".34" />
          <g transform="translate(-7.2 .6)"><circle className="hb-p1" r="2.35" fill="#FFF6EC" /></g>
          <g transform="translate(0 .6)"><circle className="hb-p2" r="2.35" fill="#FFF6EC" /></g>
          <g transform="translate(7.2 .6)"><circle className="hb-p3" r="2.35" fill="#FFF6EC" /></g>
        </g>
      </g>
    </svg>
  );
};

export default Bulles;
