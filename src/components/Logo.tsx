/** Wordmark from the Canva mockup: "Athletic AI" with a lime heartbeat line. */
export function Logo({ size = "lg" }: { size?: "lg" | "sm" }) {
  const text = size === "lg" ? "text-3xl" : "text-2xl";
  return (
    <div>
      <div className={`font-display ${text} font-black uppercase leading-none tracking-wide`}>
        Athletic <span className="text-volt">AI</span>
      </div>
      <svg
        viewBox="0 0 160 14"
        className={`mt-1.5 block ${size === "lg" ? "w-48" : "w-36"} text-volt`}
        aria-hidden="true"
      >
        <path
          d="M0 9 H112 L117 9 L121 2 L126 13 L130 5 L133 9 H160"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
