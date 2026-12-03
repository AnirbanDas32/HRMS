import '../auth.css'

export default function AuthLayout({ eyebrow = 'PEOPLE PLATFORM', title, description, children }) {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <span className="auth-brand-mark">r</span>
          <span><strong>rmcs</strong><small>PEOPLE PLATFORM</small></span>
        </div>
        <p className="auth-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="auth-description">{description}</p>
        {children}
      </section>
      <p className="auth-footer">RMCS · Secure access for your organization</p>
    </main>
  )
}
