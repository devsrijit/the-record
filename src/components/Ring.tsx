/** The site's mark: one ring. `glow` draws the large version with soft layered light. */
export function Ring({ glow = false }: { glow?: boolean }) {
  if (!glow) {
    return (
      <svg className="ring" viewBox="0 0 18 18" aria-hidden="true">
        <circle cx="9" cy="9" r="7" stroke="#F2F2F4" strokeWidth="2.1" />
      </svg>
    );
  }
  return (
    <svg className="ring" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <filter id="ring-glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id="ring-near" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <filter id="ring-edge" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation=".5" />
        </filter>
      </defs>
      <circle
        cx="60"
        cy="60"
        r="34"
        stroke="#fff"
        strokeOpacity=".22"
        strokeWidth="11"
        filter="url(#ring-glow)"
      />
      <circle
        cx="60"
        cy="60"
        r="34"
        stroke="#fff"
        strokeOpacity=".38"
        strokeWidth="6"
        filter="url(#ring-near)"
      />
      <circle cx="60" cy="60" r="34" stroke="#EDEDF0" strokeWidth="4.4" filter="url(#ring-edge)" />
    </svg>
  );
}
