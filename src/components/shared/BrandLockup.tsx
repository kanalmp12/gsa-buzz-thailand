interface BrandLockupProps {
  alt: string;
  className: string;
}

/** Keep the existing lockup in light mode and use the supplied variant in dark mode. */
export function BrandLockup({ alt, className }: BrandLockupProps) {
  return (
    <span role="img" aria-label={alt} className={`gsa-brand-lockup inline-flex ${className}`}>
      <img
        src="/brand/gsa-buzz-lockup.png"
        alt=""
        aria-hidden="true"
        width={1024}
        height={256}
        className="gsa-brand-lockup__light h-full w-auto object-contain"
      />
      <img
        src="/brand/gsa-buzz-horizontal-white.png"
        alt=""
        aria-hidden="true"
        width={5016}
        height={1254}
        className="gsa-brand-lockup__dark h-full w-auto object-contain"
      />
    </span>
  );
}
