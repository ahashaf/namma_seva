import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { AuthShell } from '../components/auth/AuthShell'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'

export function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState('')
  const [submitted, setSubmitted] = useState(false)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!identifier.trim()) {
      toast.error('Enter your registered email or mobile number.')
      return
    }
    setSubmitted(true)
    toast.success('Reset instructions requested.')
  }

  return (
    <AuthShell title="Reset password" subtitle="Enter your registered email or mobile number to request a reset.">
      {submitted ? (
        <div className="space-y-4 text-sm text-ink-700">
          <p>If an account matches <strong>{identifier.trim()}</strong>, password reset instructions have been sent. Please follow the instructions sent to your email or mobile number to set a new password.</p>
          <Link to="/login" className="inline-block font-semibold text-forest-800 hover:underline">Back to sign in</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="reset-id">Email or mobile number</Label>
            <Input id="reset-id" className="mt-1.5" value={identifier} onChange={function (e) { setIdentifier(e.target.value) }} placeholder="name@example.com or 9876543210" />
          </div>
          <Button type="submit" className="w-full">Request reset</Button>
          <p className="text-center text-xs text-ink-500">
            <Link to="/login" className="font-semibold text-forest-800 hover:underline">Back to sign in</Link>
          </p>
        </form>
      )}
    </AuthShell>
  )
}
