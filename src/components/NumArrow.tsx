/**
 * The "from → to" arrow between two numbers set in the number font (Space Mono).
 *
 * The box sits on the baseline and is 0.7em tall: Space Mono's flat digits are exactly 0.700em
 * tall, and its round digits overshoot by 0.014em at both ends, so the visual middle of every
 * digit is 0.35em above the baseline. The shaft is drawn on the box's middle line, so it lands on
 * the digits' middle at any font size. `length` is the shaft length in em of the numbers.
 */
const DIGIT_HEIGHT_EM = 0.7;
const SHAFT = 10; // viewBox units
const PAD = 1;

export function NumArrow({ length, className }: { length: number; className?: string }) {
  const unitsPerEm = SHAFT / length;
  const h = DIGIT_HEIGHT_EM * unitsPerEm;
  const w = SHAFT + PAD * 2;
  const y = h / 2;
  const head = SHAFT * 0.42;
  return (
    <svg
      className={className ? `num-arrow ${className}` : "num-arrow"}
      viewBox={`0 0 ${w} ${h}`}
      style={{ width: `${w / unitsPerEm}em`, height: `${DIGIT_HEIGHT_EM}em` }}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={`M${PAD} ${y}H${PAD + SHAFT}M${PAD + SHAFT - head} ${y - head}L${PAD + SHAFT} ${y}L${PAD + SHAFT - head} ${y + head}`}
      />
    </svg>
  );
}
