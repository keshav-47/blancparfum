interface Props {
  size?: number;
  className?: string;
}

/** The concierge's face: the BLANC mark on a dark disc. */
const ConciergeAvatar = ({ size = 32, className = "" }: Props) => (
  <span className={`inline-flex shrink-0 items-center justify-center rounded-full bg-foreground ${className}`} style={{ width: size, height: size }}>
    <img src="/brand-mark-96.png" alt="" width={93} height={96} className="h-[62%] w-[62%] object-contain brightness-0 invert" />
  </span>
);

export default ConciergeAvatar;
