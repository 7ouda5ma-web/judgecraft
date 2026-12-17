/**
 * The two pieces of artwork the original home page carried: a marble bust of
 * Socrates under a laurel arc, and the laptop that frames the product preview.
 * Both are drawn inline so they scale with the page and add no requests.
 */

export function SocratesBust() {
  return (
    <svg
      className="hero-bust"
      viewBox="0 0 260 300"
      role="img"
      aria-label="تمثال سقراط تحت إكليل غار"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="marble" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f3ece0" />
          <stop offset="55%" stopColor="#d8cdbc" />
          <stop offset="100%" stopColor="#9c9082" />
        </linearGradient>
        <linearGradient id="marbleShade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#b4a898" />
          <stop offset="45%" stopColor="#e8dfd1" />
          <stop offset="100%" stopColor="#a89a89" />
        </linearGradient>
        <linearGradient id="laurel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f4d98a" />
          <stop offset="50%" stopColor="#d4af37" />
          <stop offset="100%" stopColor="#8a6a1e" />
        </linearGradient>
        <radialGradient id="bustGlow" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="rgba(212,175,55,0.30)" />
          <stop offset="100%" stopColor="rgba(212,175,55,0)" />
        </radialGradient>
      </defs>

      <ellipse cx="130" cy="150" rx="120" ry="130" fill="url(#bustGlow)" />

      <path
        d="M40 128 C46 60 90 24 130 22 C170 24 214 60 220 128"
        fill="none"
        stroke="url(#laurel)"
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.9"
      />
      {Array.from({ length: 11 }).map((_, index) => {
        const t = index / 10;
        const x = 40 + t * 180;
        const y = 128 - Math.sin(Math.PI * t) * 106;
        const angle = -70 + t * 140;
        return (
          <ellipse
            key={index}
            cx={x}
            cy={y - 6}
            rx="7"
            ry="3.4"
            fill="url(#laurel)"
            transform={`rotate(${angle} ${x} ${y - 6})`}
            opacity="0.85"
          />
        );
      })}

      <path d="M52 300 C56 246 88 220 130 220 C172 220 204 246 208 300 Z" fill="url(#marbleShade)" />
      <path d="M92 232 C104 252 110 268 108 300 L92 300 Z" fill="rgba(120,108,94,0.35)" />
      <path d="M170 236 C158 258 152 274 154 300 L170 300 Z" fill="rgba(120,108,94,0.30)" />
      <path d="M112 196 C112 214 116 222 130 224 C144 222 148 214 148 196 Z" fill="url(#marble)" />
      <path
        d="M130 62 C158 62 176 84 176 116 C176 146 160 176 130 182 C100 176 84 146 84 116 C84 84 102 62 130 62 Z"
        fill="url(#marble)"
      />
      <path d="M104 112 C112 106 120 106 126 110" fill="none" stroke="#8b7f70" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M134 110 C140 106 148 106 156 112" fill="none" stroke="#8b7f70" strokeWidth="2.6" strokeLinecap="round" />
      <ellipse cx="116" cy="118" rx="3.4" ry="2.6" fill="#6f6558" />
      <ellipse cx="145" cy="118" rx="3.4" ry="2.6" fill="#6f6558" />
      <path d="M130 116 C128 128 126 134 130 138" fill="none" stroke="#a2947f" strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M96 140 C100 172 112 190 130 194 C148 190 160 172 164 140 C158 158 148 168 130 170 C112 168 102 158 96 140 Z"
        fill="#cfc3b1"
      />
      <path d="M108 150 C114 170 120 180 130 184" fill="none" stroke="rgba(150,138,120,0.6)" strokeWidth="2" />
      <path d="M152 150 C146 170 140 180 130 184" fill="none" stroke="rgba(150,138,120,0.6)" strokeWidth="2" />
      <path d="M88 104 C96 78 112 68 130 68 C148 68 164 78 172 104 C164 88 150 82 130 82 C110 82 96 88 88 104 Z" fill="#c4b8a6" />
    </svg>
  );
}

export function LaptopFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="laptop">
      <div className="laptop-screen">
        <div className="laptop-bezel">{children}</div>
      </div>
      <div className="laptop-base" aria-hidden="true">
        <span className="laptop-notch" />
      </div>
    </div>
  );
}
