import { useEffect, useState } from 'react'
import { Plus, RefreshCw, SlidersHorizontal } from 'lucide-react'
import {
  adjustLeaveBalance,
  createLeaveHoliday,
  createLeavePolicy,
  createLeaveType,
  getEmployees,
  setLeaveHolidayStatus,
  setLeavePolicyStatus,
  setLeaveTypeStatus,
} from '../api/leaveApi.js'

function todayString() {
  return new Date().toISOString().slice(0, 10)
}

function formatDays(halfDayUnits) {
  return `${halfDayUnits / 2} ${halfDayUnits === 2 ? 'day' : 'days'}`
}

export default function LeaveAdminPanel({
  accessToken,
  leaveTypes,
  policies,
  holidays,
  onRefresh,
}) {
  const [employees, setEmployees] = useState([])
  const [settingsError, setSettingsError] = useState('')
  const [settingsNotice, setSettingsNotice] = useState('')
  const [typeForm, setTypeForm] = useState({
    code: '',
    name: '',
    classification: '',
    description: '',
  })
  const [policyForm, setPolicyForm] = useState({
    leaveTypeId: '',
    name: '',
    effectiveFrom: todayString(),
    financialYearStartMonth: '',
    annualAllocationDays: '',
    accrualFrequency: '',
    minimumNoticeCalendarDays: '0',
    minimumServiceDays: '0',
    allowPastDateApplications: false,
    allowHalfDays: false,
    allowNegativeBalance: false,
    carryForwardAllowed: false,
    carryForwardLimitDays: '0',
    carryForwardExpiresAfterMonths: '',
    encashmentEligible: false,
    approverType: '',
    roleKey: '',
  })
  const [holidayForm, setHolidayForm] = useState({
    name: '',
    date: '',
    type: '',
    description: '',
  })
  const [adjustmentForm, setAdjustmentForm] = useState({
    employeeId: '',
    leaveTypeId: '',
    amountDays: '',
    note: '',
  })
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    let active = true
    getEmployees(accessToken).then((result) => {
      if (active) setEmployees(result)
    }).catch((error) => {
      if (active) setSettingsError(error.message)
    })
    return () => {
      active = false
    }
  }, [accessToken])

  async function runAction(action, message) {
    setSettingsError('')
    setSettingsNotice('')
    setIsSaving(true)
    try {
      await action()
      await onRefresh()
      setSettingsNotice(message)
    } catch (error) {
      setSettingsError(error.message)
    } finally {
      setIsSaving(false)
    }
  }

  async function submitType(event) {
    event.preventDefault()
    await runAction(async () => {
      await createLeaveType(accessToken, typeForm)
      setTypeForm({ code: '', name: '', classification: '', description: '' })
    }, 'Leave type created.')
  }

  async function submitPolicy(event) {
    event.preventDefault()
    const annualAllocationHalfDayUnits = Number(policyForm.annualAllocationDays) * 2
    const carryForwardLimitHalfDayUnits = policyForm.carryForwardAllowed
      ? Number(policyForm.carryForwardLimitDays) * 2
      : 0
    if (!Number.isInteger(annualAllocationHalfDayUnits)
      || !Number.isInteger(carryForwardLimitHalfDayUnits)) {
      setSettingsError('Leave allocations must use whole or half days.')
      return
    }
    await runAction(async () => {
      await createLeavePolicy(accessToken, {
        leaveTypeId: policyForm.leaveTypeId,
        name: policyForm.name,
        scope: 'organization',
        effectiveFrom: policyForm.effectiveFrom,
        financialYearStartMonth: Number(policyForm.financialYearStartMonth),
        annualAllocationHalfDayUnits,
        accrualFrequency: policyForm.accrualFrequency,
        minimumNoticeCalendarDays: Number(policyForm.minimumNoticeCalendarDays),
        minimumServiceDays: Number(policyForm.minimumServiceDays),
        allowPastDateApplications: policyForm.allowPastDateApplications,
        allowHalfDays: policyForm.allowHalfDays,
        allowNegativeBalance: policyForm.allowNegativeBalance,
        carryForwardAllowed: policyForm.carryForwardAllowed,
        carryForwardLimitHalfDayUnits,
        ...(policyForm.carryForwardAllowed && policyForm.carryForwardExpiresAfterMonths
          ? { carryForwardExpiresAfterMonths: Number(policyForm.carryForwardExpiresAfterMonths) }
          : {}),
        encashmentEligible: policyForm.encashmentEligible,
        approvalSteps: [{
          sequence: 1,
          approverType: policyForm.approverType,
          ...(policyForm.approverType === 'role' ? { roleKey: policyForm.roleKey } : {}),
          required: true,
        }],
      })
      setPolicyForm((current) => ({ ...current, name: '' }))
    }, 'Leave policy created.')
  }

  async function submitHoliday(event) {
    event.preventDefault()
    await runAction(async () => {
      await createLeaveHoliday(accessToken, {
        ...holidayForm,
        scope: 'organization',
      })
      setHolidayForm({ name: '', date: '', type: '', description: '' })
    }, 'Holiday added to the organization calendar.')
  }

  async function submitAdjustment(event) {
    event.preventDefault()
    const amountHalfDayUnits = Number(adjustmentForm.amountDays) * 2
    if (!Number.isInteger(amountHalfDayUnits) || amountHalfDayUnits === 0) {
      setSettingsError('Enter a non-zero adjustment in whole or half days.')
      return
    }
    await runAction(async () => {
      await adjustLeaveBalance(accessToken, {
        employeeId: adjustmentForm.employeeId,
        leaveTypeId: adjustmentForm.leaveTypeId,
        amountHalfDayUnits,
        idempotencyKey: window.crypto.randomUUID(),
        note: adjustmentForm.note,
      })
      setAdjustmentForm((current) => ({ ...current, amountDays: '', note: '' }))
    }, 'Balance adjustment recorded.')
  }

  const activeTypes = leaveTypes.filter((leaveType) => leaveType.status === 'active')

  return (
    <section className="leave-admin-section" aria-label="Leave configuration">
      <div className="module-panel-heading leave-admin-heading">
        <div>
          <h2><SlidersHorizontal size={16} /> Leave setup</h2>
          <p>Configure leave types, policies, holidays, and balance corrections for this organization.</p>
        </div>
        <button className="module-button" type="button" onClick={onRefresh} disabled={isSaving}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {settingsError && <p className="module-form-error" role="alert">{settingsError}</p>}
      {settingsNotice && <p className="module-form-success" role="status">{settingsNotice}</p>}

      <div className="leave-admin-grid">
        <section className="module-panel leave-admin-card">
          <h3>Leave types</h3>
          <form className="module-form" onSubmit={submitType}>
            <label>
              Code
              <input required value={typeForm.code} maxLength="30" onChange={(event) => setTypeForm({ ...typeForm, code: event.target.value })} placeholder="ANNUAL" />
            </label>
            <label>
              Name
              <input required minLength="2" maxLength="100" value={typeForm.name} onChange={(event) => setTypeForm({ ...typeForm, name: event.target.value })} placeholder="Annual leave" />
            </label>
            <label>
              Balance classification
              <select required value={typeForm.classification} onChange={(event) => setTypeForm({ ...typeForm, classification: event.target.value })}>
                <option value="">Select classification</option>
                <option value="paid">Paid</option>
                <option value="unpaid">Unpaid</option>
              </select>
            </label>
            <label>
              Description
              <input value={typeForm.description} maxLength="500" onChange={(event) => setTypeForm({ ...typeForm, description: event.target.value })} />
            </label>
            <button className="module-button module-button-primary" type="submit" disabled={isSaving}>
              <Plus size={14} /> Add leave type
            </button>
          </form>
          <ul className="leave-admin-list">
            {leaveTypes.map((leaveType) => (
              <li key={leaveType.id}>
                <span><strong>{leaveType.name}</strong><small>{leaveType.code} · {leaveType.classification}</small></span>
                <button
                  type="button"
                  className="module-row-action"
                  disabled={isSaving || leaveType.isSystem}
                  onClick={() => runAction(
                    () => setLeaveTypeStatus(accessToken, leaveType.id, leaveType.status === 'active' ? 'inactive' : 'active'),
                    `Leave type ${leaveType.status === 'active' ? 'deactivated' : 'activated'}.`,
                  )}
                >
                  {leaveType.status === 'active' ? 'Deactivate' : 'Activate'}
                </button>
              </li>
            ))}
            {leaveTypes.length === 0 && <li className="leave-admin-empty">No leave types configured.</li>}
          </ul>
        </section>

        <section className="module-panel leave-admin-card">
          <h3>Organization policy</h3>
          {activeTypes.length === 0 ? (
            <p className="leave-admin-help">Create an active leave type before configuring its policy.</p>
          ) : (
            <form className="module-form" onSubmit={submitPolicy}>
              <label>
                Leave type
                <select required value={policyForm.leaveTypeId} onChange={(event) => setPolicyForm({ ...policyForm, leaveTypeId: event.target.value })}>
                  <option value="">Select a leave type</option>
                  {activeTypes.map((leaveType) => <option key={leaveType.id} value={leaveType.id}>{leaveType.name}</option>)}
                </select>
              </label>
              <label>
                Policy name
                <input required minLength="2" maxLength="120" value={policyForm.name} onChange={(event) => setPolicyForm({ ...policyForm, name: event.target.value })} placeholder="Annual leave 2026" />
              </label>
              <div className="module-form-grid">
                <label>
                  Effective from
                  <input type="date" required value={policyForm.effectiveFrom} onChange={(event) => setPolicyForm({ ...policyForm, effectiveFrom: event.target.value })} />
                </label>
                <label>
                  Financial year starts
                  <select required value={policyForm.financialYearStartMonth} onChange={(event) => setPolicyForm({ ...policyForm, financialYearStartMonth: event.target.value })}>
                    <option value="">Select month</option>
                    {Array.from({ length: 12 }, (_, index) => (
                      <option key={index + 1} value={index + 1}>{new Date(2026, index, 1).toLocaleString('en', { month: 'long' })}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="module-form-grid">
                <label>
                  Annual allocation (days)
                  <input type="number" required min="0" step="0.5" value={policyForm.annualAllocationDays} onChange={(event) => setPolicyForm({ ...policyForm, annualAllocationDays: event.target.value })} />
                </label>
                <label>
                  Accrual
                  <select required value={policyForm.accrualFrequency} onChange={(event) => setPolicyForm({ ...policyForm, accrualFrequency: event.target.value })}>
                    <option value="">Select accrual</option>
                    <option value="none">No automatic accrual</option>
                    <option value="monthly">Monthly</option>
                    <option value="annual">Annual grant</option>
                  </select>
                </label>
              </div>
              <div className="module-form-grid">
                <label>
                  Minimum notice (calendar days)
                  <input type="number" required min="0" max="365" value={policyForm.minimumNoticeCalendarDays} onChange={(event) => setPolicyForm({ ...policyForm, minimumNoticeCalendarDays: event.target.value })} />
                </label>
                <label>
                  Minimum service (days)
                  <input type="number" required min="0" value={policyForm.minimumServiceDays} onChange={(event) => setPolicyForm({ ...policyForm, minimumServiceDays: event.target.value })} />
                </label>
              </div>
              <label>
                Required approver
                <select required value={policyForm.approverType} onChange={(event) => setPolicyForm({ ...policyForm, approverType: event.target.value })}>
                  <option value="">Select approver</option>
                  <option value="manager">Employee&apos;s manager</option>
                  <option value="role">Organization role</option>
                </select>
              </label>
              {policyForm.approverType === 'role' && (
                <label>
                  Approver role key
                  <input required value={policyForm.roleKey} onChange={(event) => setPolicyForm({ ...policyForm, roleKey: event.target.value.toLowerCase() })} placeholder="hr-admin" />
                </label>
              )}
              <div className="leave-policy-toggles">
                <label><input type="checkbox" checked={policyForm.allowHalfDays} onChange={(event) => setPolicyForm({ ...policyForm, allowHalfDays: event.target.checked })} /> Allow half days</label>
                <label><input type="checkbox" checked={policyForm.allowPastDateApplications} onChange={(event) => setPolicyForm({ ...policyForm, allowPastDateApplications: event.target.checked })} /> Allow past-date requests</label>
                <label><input type="checkbox" checked={policyForm.allowNegativeBalance} onChange={(event) => setPolicyForm({ ...policyForm, allowNegativeBalance: event.target.checked })} /> Allow negative balance</label>
                <label><input type="checkbox" checked={policyForm.carryForwardAllowed} onChange={(event) => setPolicyForm({ ...policyForm, carryForwardAllowed: event.target.checked })} /> Allow carry-forward</label>
                <label><input type="checkbox" checked={policyForm.encashmentEligible} onChange={(event) => setPolicyForm({ ...policyForm, encashmentEligible: event.target.checked })} /> Eligible for encashment</label>
              </div>
              {policyForm.carryForwardAllowed && (
                <div className="module-form-grid">
                  <label>
                    Carry-forward limit (days)
                    <input type="number" required min="0" step="0.5" value={policyForm.carryForwardLimitDays} onChange={(event) => setPolicyForm({ ...policyForm, carryForwardLimitDays: event.target.value })} />
                  </label>
                  <label>
                    Carry-forward expires after (months)
                    <input type="number" min="1" max="120" value={policyForm.carryForwardExpiresAfterMonths} onChange={(event) => setPolicyForm({ ...policyForm, carryForwardExpiresAfterMonths: event.target.value })} />
                  </label>
                </div>
              )}
              <p className="leave-admin-help">Policies are organization-wide here. No regional entitlement values are prefilled.</p>
              <button className="module-button module-button-primary" type="submit" disabled={isSaving}>
                <Plus size={14} /> Add policy
              </button>
            </form>
          )}
          <ul className="leave-admin-list">
            {policies.map((policy) => (
              <li key={policy.id}>
                <span><strong>{policy.name}</strong><small>{policy.leaveType} · {formatDays(policy.annualAllocationHalfDayUnits)} / year · {policy.status}</small></span>
                <button
                  type="button"
                  className="module-row-action"
                  disabled={isSaving}
                  onClick={() => runAction(
                    () => setLeavePolicyStatus(accessToken, policy.id, policy.status === 'active' ? 'inactive' : 'active'),
                    `Policy ${policy.status === 'active' ? 'deactivated' : 'activated'}.`,
                  )}
                >
                  {policy.status === 'active' ? 'Deactivate' : 'Activate'}
                </button>
              </li>
            ))}
            {policies.length === 0 && <li className="leave-admin-empty">No leave policies configured.</li>}
          </ul>
        </section>

        <section className="module-panel leave-admin-card">
          <h3>Holiday calendar</h3>
          <form className="module-form" onSubmit={submitHoliday}>
            <label>
              Holiday name
              <input required minLength="2" maxLength="120" value={holidayForm.name} onChange={(event) => setHolidayForm({ ...holidayForm, name: event.target.value })} />
            </label>
            <div className="module-form-grid">
              <label>
                Date
                <input type="date" required value={holidayForm.date} onChange={(event) => setHolidayForm({ ...holidayForm, date: event.target.value })} />
              </label>
              <label>
                Holiday type
                <select required value={holidayForm.type} onChange={(event) => setHolidayForm({ ...holidayForm, type: event.target.value })}>
                  <option value="">Select type</option>
                  <option value="public">Public</option>
                  <option value="organization">Organization</option>
                  <option value="regional">Regional</option>
                  <option value="optional">Optional</option>
                </select>
              </label>
            </div>
            <label>
              Description
              <input maxLength="1000" value={holidayForm.description} onChange={(event) => setHolidayForm({ ...holidayForm, description: event.target.value })} />
            </label>
            <button className="module-button module-button-primary" type="submit" disabled={isSaving}>
              <Plus size={14} /> Add holiday
            </button>
          </form>
          <ul className="leave-admin-list">
            {holidays.slice(0, 8).map((holiday) => (
              <li key={holiday.id}>
                <span><strong>{holiday.name}</strong><small>{holiday.date} · {holiday.type} · {holiday.status}</small></span>
                <button
                  type="button"
                  className="module-row-action"
                  disabled={isSaving}
                  onClick={() => runAction(
                    () => setLeaveHolidayStatus(
                      accessToken,
                      holiday.id,
                      holiday.status === 'active' ? 'cancelled' : 'active',
                    ),
                    holiday.status === 'active' ? 'Holiday cancelled.' : 'Holiday reactivated.',
                  )}
                >
                  {holiday.status === 'active' ? 'Cancel' : 'Reactivate'}
                </button>
              </li>
            ))}
            {holidays.length === 0 && <li className="leave-admin-empty">No holidays configured for the current year.</li>}
          </ul>
        </section>

        <section className="module-panel leave-admin-card">
          <h3>Balance adjustment</h3>
          <p className="leave-admin-help">Record a positive or negative correction. Every adjustment is audited and requires a unique request.</p>
          <form className="module-form" onSubmit={submitAdjustment}>
            <label>
              Employee
              <select required value={adjustmentForm.employeeId} onChange={(event) => setAdjustmentForm({ ...adjustmentForm, employeeId: event.target.value })}>
                <option value="">Select employee</option>
                {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.displayName} · {employee.employeeNumber}</option>)}
              </select>
            </label>
            <label>
              Paid leave type
              <select required value={adjustmentForm.leaveTypeId} onChange={(event) => setAdjustmentForm({ ...adjustmentForm, leaveTypeId: event.target.value })}>
                <option value="">Select leave type</option>
                {activeTypes.filter((type) => type.classification === 'paid').map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
              </select>
            </label>
            <div className="module-form-grid">
              <label>
                Adjustment (days)
                <input type="number" required step="0.5" value={adjustmentForm.amountDays} onChange={(event) => setAdjustmentForm({ ...adjustmentForm, amountDays: event.target.value })} placeholder="e.g. 1 or -0.5" />
              </label>
              <label>
                Reason
                <input required maxLength="1000" value={adjustmentForm.note} onChange={(event) => setAdjustmentForm({ ...adjustmentForm, note: event.target.value })} />
              </label>
            </div>
            <button className="module-button" type="submit" disabled={isSaving || employees.length === 0}>
              Record adjustment
            </button>
          </form>
        </section>
      </div>
    </section>
  )
}
