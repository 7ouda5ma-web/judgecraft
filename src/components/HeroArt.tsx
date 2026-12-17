/**
 * The two pieces of artwork the original home page carried: a marble bust of
 * Socrates under a laurel arc, and the laptop that frames the product preview.
 * Both are drawn inline so they scale with the page and add no requests.
 */

export function SocratesBust() {
  return (
    <svg
      className="hero-bust"
      viewBox="0 0 280 320"
      role="img"
      aria-label="تمثال سقراط تحت إكليل غار"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="marble" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#f6efe2" />
          <stop offset="42%" stopColor="#d9cdb9" />
          <stop offset="100%" stopColor="#8f8371" />
        </linearGradient>
        <linearGradient id="marbleShade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#a99c8a" />
          <stop offset="40%" stopColor="#efe6d6" />
          <stop offset="100%" stopColor="#9d907e" />
        </linearGradient>
        <linearGradient id="beard" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#cfc2ac" />
          <stop offset="100%" stopColor="#7f7361" />
        </linearGradient>
        <linearGradient id="laurel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f7e2a3" />
          <stop offset="50%" stopColor="#d4af37" />
          <stop offset="100%" stopColor="#7d5f18" />
        </linearGradient>
        <radialGradient id="bustGlow" cx="50%" cy="42%" r="58%">
          <stop offset="0%" stopColor="rgba(212,175,55,0.34)" />
          <stop offset="70%" stopColor="rgba(212,175,55,0.08)" />
          <stop offset="100%" stopColor="rgba(212,175,55,0)" />
        </radialGradient>
      </defs>

      <ellipse cx="140" cy="150" rx="132" ry="140" fill="url(#bustGlow)" />

      {/* laurel arc over the head */}
      <path
        d="M34 150 C40 76 86 30 140 28 C194 30 240 76 246 150"
        fill="none"
        stroke="url(#laurel)"
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.95"
      />
      {Array.from({ length: 13 }).map((_, index) => {
        const t = index / 12;
        const x = 34 + t * 212;
        const y = 150 - Math.sin(Math.PI * t) * 122;
        const angle = -78 + t * 156;
        return (
          <ellipse
            key={index}
            cx={x}
            cy={y - 7}
            rx="8"
            ry="3.6"
            fill="url(#laurel)"
            transform={`rotate(${angle} ${x} ${y - 7})`}
            opacity="0.9"
          />
        );
      })}

      {/* plinth */}
      <rect x="78" y="286" width="124" height="12" rx="3" fill="#8f8371" />
      <rect x="90" y="272" width="100" height="14" rx="3" fill="#a4977f" />

      {/* shoulders and drapery */}
      <path d="M52 274 C58 226 92 200 140 200 C188 200 222 226 228 274 Z" fill="url(#marbleShade)" />
      <path d="M104 210 C118 232 124 252 122 274 L100 274 Z" fill="rgba(110,99,85,0.32)" />
      <path d="M176 214 C162 236 156 254 158 274 L180 274 Z" fill="rgba(110,99,85,0.28)" />
      <path d="M140 200 C132 214 128 226 130 240" fill="none" stroke="rgba(120,108,92,0.35)" strokeWidth="2" />

      {/* neck */}
      <path d="M118 176 C118 196 124 206 140 208 C156 206 162 196 162 176 Z" fill="url(#marble)" />

      {/* head */}
      <path
        d="M140 46 C172 46 192 72 192 108 C192 140 178 168 140 178 C102 168 88 140 88 108 C88 72 108 46 140 46 Z"
        fill="url(#marble)"
      />
      {/* hair mass */}
      <path
        d="M88 104 C92 70 112 50 140 50 C168 50 188 70 192 104 C186 84 168 70 140 70 C112 70 94 84 88 104 Z"
        fill="#cdc1ae"
      />
      <path d="M96 92 C106 76 120 68 140 68" fill="none" stroke="rgba(140,128,110,0.45)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M184 92 C174 76 160 68 140 68" fill="none" stroke="rgba(140,128,110,0.45)" strokeWidth="2.2" strokeLinecap="round" />

      {/* brow */}
      <path d="M104 104 C114 96 124 96 132 101" fill="none" stroke="#7d7264" strokeWidth="3" strokeLinecap="round" />
      <path d="M148 101 C156 96 166 96 176 104" fill="none" stroke="#7d7264" strokeWidth="3" strokeLinecap="round" />
      {/* eyes */}
      <ellipse cx="120" cy="113" rx="4.4" ry="3.2" fill="#5f5648" />
      <ellipse cx="160" cy="113" rx="4.4" ry="3.2" fill="#5f5648" />
      {/* nose and cheek shadow */}
      <path d="M140 108 C137 122 134 130 140 134" fill="none" stroke="#a4977f" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M96 118 C102 134 108 144 118 150" fill="none" stroke="rgba(150,138,120,0.35)" strokeWidth="2.4" />
      <path d="M184 118 C178 134 172 144 162 150" fill="none" stroke="rgba(150,138,120,0.35)" strokeWidth="2.4" />

      {/* beard */}
      <path
        d="M98 132 C102 164 114 186 140 196 C166 186 178 164 182 132 C176 152 164 164 140 168 C116 164 104 152 98 132 Z"
        fill="url(#beard)"
      />
      <path d="M114 150 C120 172 128 184 140 190" fill="none" stroke="rgba(122,111,94,0.55)" strokeWidth="2.2" />
      <path d="M166 150 C160 172 152 184 140 190" fill="none" stroke="rgba(122,111,94,0.55)" strokeWidth="2.2" />
      <path d="M128 150 C130 168 134 180 140 186" fill="none" stroke="rgba(122,111,94,0.35)" strokeWidth="2" />
      <path d="M120 138 C128 134 152 134 160 138" fill="none" stroke="#8d8170" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M170 60 C186 74 194 92 194 112 C194 140 182 162 164 174 C180 150 186 128 184 108 C182 88 178 72 170 60 Z" fill="rgba(120,108,92,0.18)" />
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
