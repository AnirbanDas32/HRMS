import { useState } from 'react'
import { Copy, MailPlus } from 'lucide-react'
import { createInvitation } from '../api/authApi.js'
import '../../shared/module-pages.css'

const inviteRoles = [
  { key: 'hr-admin', name: 'HR Admin' },
  { key: 'hr-manager', name: 'HR Manager' },
  { key: 'department-manager', name: 'Department Manager' },
  { key: 'employee', name: 'Employee' },
]

export default function UsersPage({ accessToken }) {
  const [email, setEmail] = useState('')
  const [roleKey, setRoleKey] = useState('employee')
  const [invitation, setInvitation] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    setIsSubmitting(true)
    try {
      const created = await createInvitation(accessToken, { email, roleKey })
      setInvitation(created)
      setEmail('')
      setMessage('Invitation created. Copy and share the link securely.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function copyInvitation() {
    try {
      await navigator.clipboard.writeText(invitation.inviteUrl)
      setMessage('Invitation link copied.')
    } catch {
      setError('Clipboard access is unavailable. Select and copy the invitation link below.')
    }
  }

  return (
    <section className="module-page">
      <div className="module-heading-row">
        <div>
          <p className="module-eyebrow">ACCESS MANAGEMENT</p>
          <h1>Users</h1>
          <p>Invite people into your organization with an assigned starting role.</p>
        </div>
      </div>

      <div className="module-users-grid">
        <section className="module-panel" aria-label="Invite a user">
          <div className="module-panel-heading">
            <div><h2>Invite a teammate</h2><p>Invitations expire after a limited time and can be accepted once.</p></div>
          </div>
          <form className="module-form" onSubmit={submit}>
            <label>
              Work email
              <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            <label>
              Starting role
              <select value={roleKey} onChange={(event) => setRoleKey(event.target.value)}>
                {inviteRoles.map((role) => <option key={role.key} value={role.key}>{role.name}</option>)}
              </select>
            </label>
            {error && <p className="module-form-error" role="alert">{error}</p>}
            {message && <p className="module-form-success" role="status">{message}</p>}
            <div className="module-form-actions">
              <button className="module-button module-button-primary" type="submit" disabled={isSubmitting}>
                <MailPlus size={15} />{isSubmitting ? 'Creating invite…' : 'Create invitation'}
              </button>
            </div>
          </form>
        </section>

        <aside className="module-panel module-invitation-guidance">
          <span className="module-stat-icon module-stat-icon-purple"><MailPlus size={18} /></span>
          <h2>Keep invite links private</h2>
          <p>The one-time link is shown only in this response. Share it directly with the intended teammate; it grants account setup for the selected organization and role.</p>
          <p>Existing user directory and role-permission management will be connected in a later phase.</p>
        </aside>
      </div>

      {invitation && (
        <section className="module-panel module-invitation-result" aria-label="Created invitation">
          <div className="module-panel-heading">
            <div><h2>Invitation link</h2><p>For {invitation.email} · {invitation.role.name} · Expires {new Date(invitation.expiresAt).toLocaleString()}</p></div>
            <button className="module-button" onClick={copyInvitation}><Copy size={15} /> Copy link</button>
          </div>
          <a className="module-invitation-link" href={invitation.inviteUrl}>{invitation.inviteUrl}</a>
        </section>
      )}
      <p className="module-data-note">User invitations are stored in MongoDB with hashed tokens. Passwords are never sent until the invitee sets their own.</p>
    </section>
  )
}
