export default function Card({ children, className = '', ...rest }) {
    // `className` lets the parent add layout (e.g. a max-width) without
    // changing the card's own look. We append it after the base styles.
    const base = 'bg-card border border-border rounded-2xl shadow-card p-12';

    return (
        <div className={`${base} ${className}`} {...rest}>
            {children}
        </div>
    );
}
