export default function Button({
  variant = "primary",
  size = "wide",
  className = "",
  children,
  ...rest
}) {
  const base = "rounded-lg font-semibold transition-colors";
  const variants = {
    primary: "bg-green-dark text-white hover:opacity-90",
    ghost: "bg-gray-200 text-green-dark hover:bg-green-soft",
  };
  const sizes = {
    wide: "w-full px-6 py-4 text-lg",
    normal: "w-2/5 px-6 py-4 text-lg",
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
