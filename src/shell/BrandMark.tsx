export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <img
      src="/icons/brand-mark.svg"
      alt=""
      width={size}
      height={size}
      aria-hidden="true"
      className="av-brand-mark"
    />
  );
}
