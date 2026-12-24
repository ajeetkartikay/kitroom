/*
 * The playing area of each sport, seen from above. It is how a sport is recognised everywhere
 * in the app. The floor colours are in styles.css, under .court[data-sport].
 */
const MARKINGS = {
  Football: (
    <>
      <rect x="10" y="10" width="300" height="140" />
      <path d="M160 10v140M10 40h46v80H10M310 40h-46v80h46M10 60h18v40H10M310 60h-18v40h18" />
      <circle cx="160" cy="80" r="26" />
      <path d="M56 66a18 18 0 0 1 0 28M264 66a18 18 0 0 0 0 28" />
    </>
  ),
  Cricket: (
    <>
      <ellipse cx="160" cy="80" rx="150" ry="70" />
      <ellipse cx="160" cy="80" rx="88" ry="44" strokeDasharray="7 7" />
      <rect className="court-fill" x="118" y="70" width="84" height="20" />
      <path d="M130 66v28M190 66v28" />
    </>
  ),
  Badminton: (
    <>
      <rect x="10" y="15" width="300" height="130" />
      <path d="M10 26h300M10 134h300M24 15v130M296 15v130M116 15v130M204 15v130M10 80h106M204 80h106" />
      <path d="M160 6v148" strokeDasharray="5 5" />
    </>
  ),
  Basketball: (
    <>
      <rect x="10" y="10" width="300" height="140" />
      <path d="M160 10v140M10 56h58v48H10M310 56h-58v48h58" />
      <circle cx="160" cy="80" r="20" /><circle cx="68" cy="80" r="20" /><circle cx="252" cy="80" r="20" />
      <path d="M10 20h22a62 60 0 0 1 0 120H10M310 20h-22a62 60 0 0 0 0 120h22" />
    </>
  ),
  Volleyball: (
    <>
      <rect className="court-fill" x="25" y="15" width="270" height="130" />
      <rect x="25" y="15" width="270" height="130" />
      <path d="M115 15v130M205 15v130" />
      <path d="M160 6v148" strokeWidth="4" />
    </>
  ),
  'Table tennis': (
    <>
      <rect x="20" y="15" width="280" height="130" />
      <path d="M20 80h280" strokeWidth="1.5" />
      <path d="M160 4v152" strokeWidth="4" />
    </>
  ),
  Athletics: (
    <>
      {[8, 20, 32, 44].map((i) => (
        <rect key={i} x={i} y={i} width={320 - i * 2} height={160 - i * 2} rx={80 - i} />
      ))}
      <path d="M190 116v36" strokeWidth="4" />
    </>
  ),
  Fitness: (
    <>
      <circle cx="160" cy="80" r="70" /><circle cx="160" cy="80" r="56" /><circle cx="160" cy="80" r="12" />
      <path d="M0 74h90M0 86h90M230 74h90M230 86h90" />
    </>
  ),
  Other: <path d="M10 10h300v140H10zM10 57h300M10 103h300M110 10v47M210 57v46M85 103v47" />,
};

export function Court({ sport, className = '', children }) {
  return (
    <div className={`court ${className}`} data-sport={sport}>
      <svg viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{MARKINGS[sport]}</svg>
      {children}
    </div>
  );
}
