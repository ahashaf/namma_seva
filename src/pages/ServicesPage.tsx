import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  Info,
  Loader2,
  MapPin,
  Package,
  Receipt,
  ShoppingBasket,
  Store,
  Truck,
} from 'lucide-react'
import { PageHeader } from '../components/shared/PageHeader'
import { ServiceStatusBadge } from '../components/shared/StatusBadge'
import { EmptyState } from '../components/shared/EmptyState'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Badge } from '../components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { Textarea } from '../components/ui/input'
import { Label } from '../components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog'
import { useAppStore } from '../store/useAppStore'
import { SAMPLE_LPG, SAMPLE_RATION } from '../mocks/services'
import { daysUntil, formatDate, formatDateTime } from '../lib/utils'

export function ServicesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') === 'lpg' ? 'lpg' : 'ration'
  const serviceRequests = useAppStore((state) => state.serviceRequests)
  const requestCylinderBooking = useAppStore((state) => state.requestCylinderBooking)
  const linkedUtilities = useAppStore((state) => state.linkedUtilities)
  const submitRationIssue = useAppStore((state) => state.submitRationIssue)
  const pushNotification = useAppStore((state) => state.pushNotification)

  const [bookingOpen, setBookingOpen] = useState(false)
  const [booking, setBooking] = useState(false)
  const [lastBookingRef, setLastBookingRef] = useState<string | null>(null)
  const [issueOpen, setIssueOpen] = useState(false)
  const [issueText, setIssueText] = useState('')
  const [issueError, setIssueError] = useState<string | null>(null)
  const [issueSending, setIssueSending] = useState(false)

  const lpgRequests = useMemo(
    () => serviceRequests.filter((request) => request.type === 'lpg-booking'),
    [serviceRequests],
  )
  const rationRequests = useMemo(
    () => serviceRequests.filter((request) => request.type === 'ration-issue'),
    [serviceRequests],
  )

  const setTab = (value: string) => {
    setSearchParams(value === 'lpg' ? { tab: 'lpg' } : { tab: 'ration' }, { replace: true })
  }

  const book = async () => {
    setBooking(true)
    try {
      const request = await requestCylinderBooking()
      setLastBookingRef(request.reference)
      setBookingOpen(false)
      toast.success('Booking requested', {
        description: `Reference ${request.reference}. The distributor will confirm your delivery slot.`,
      })
    } catch {
      toast.error('Booking failed', { description: 'The LPG service could not respond.' })
    } finally {
      setBooking(false)
    }
  }

  const sendRationIssue = async () => {
    if (issueText.trim().length < 10) {
      setIssueError('Describe the issue in at least 10 characters.')
      return
    }
    setIssueSending(true)
    try {
      const request = await submitRationIssue(issueText.trim())
      setIssueOpen(false)
      setIssueText('')
      setIssueError(null)
      toast.success('Ration issue reported', {
        description: `Reference ${request.reference}. The fair price shop desk will review it.`,
      })
    } catch {
      toast.error('Could not report the issue', { description: 'Please try again.' })
    } finally {
      setIssueSending(false)
    }
  }

  const setReminder = () => {
    pushNotification({
      title: 'Ration collection reminder set',
      body: `You will be reminded before ${formatDate(SAMPLE_RATION.reminderDate)} for ${SAMPLE_RATION.shop.name}.`,
      category: 'service',
      to: '/app/services?tab=ration',
    })
    toast.success('Reminder set')
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Everyday services"
        title="Ration and LPG, in one place"
        description="Check your entitlements, find your fair price shop and book an LPG refill."
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="ration">
            <ShoppingBasket className="h-4 w-4" /> Ration services
          </TabsTrigger>
          <TabsTrigger value="lpg">
            <Flame className="h-4 w-4" /> LPG services
          </TabsTrigger>
        </TabsList>

        <TabsContent value="ration" className="space-y-4">
          {linkedUtilities.ration ? (
          <div className="grid gap-4 lg:grid-cols-[1.4fr_0.9fr]">
            <Card>
              <CardContent className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emeraldteal-50 text-emeraldteal-800">
                      <ShoppingBasket className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="text-base font-semibold text-ink-900">Ration card</h2>
                      <p className="font-mono text-xs text-ink-500">{SAMPLE_RATION.cardNumberMasked}</p>
                      <p className="mt-1 text-xs text-ink-500">{SAMPLE_RATION.cardType}</p>
                    </div>
                  </div>
                  <Badge variant="success">Entitlement ready</Badge>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl bg-paper p-3">
                    <p className="text-[11px] text-ink-500">Distribution month</p>
                    <p className="mt-0.5 text-sm font-semibold text-ink-900">{SAMPLE_RATION.distributionMonth}</p>
                  </div>
                  <div className="rounded-xl bg-paper p-3">
                    <p className="text-[11px] text-ink-500">Members linked</p>
                    <p className="mt-0.5 text-sm font-semibold text-ink-900">{SAMPLE_RATION.membersLinked}</p>
                  </div>
                  <div className="rounded-xl bg-paper p-3">
                    <p className="text-[11px] text-ink-500">Status</p>
                    <p className="mt-0.5 text-sm font-semibold text-green-800">Ready for collection</p>
                  </div>
                </div>

                <h3 className="mt-5 text-sm font-semibold text-ink-900">Monthly entitlement</h3>
                <ul className="mt-2 divide-y divide-ink-900/5 rounded-xl border border-ink-900/10">
                  {SAMPLE_RATION.monthlyEntitlement.map((item) => (
                    <li key={item.item} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm">
                      <span className="text-ink-700">{item.item}</span>
                      <span className="font-semibold text-ink-900">{item.quantity}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" onClick={setReminder}>
                    <BellRing /> Set collection reminder
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setIssueOpen(true)}>
                    <AlertTriangle /> Report a ration issue
                  </Button>
                </div>
                <p className="mt-2 text-[11px] text-ink-400">
                  Reminders are stored in this browser only. No SMS or call is sent.
                </p>
              </CardContent>
            </Card>

            <div className="space-y-4">
              <Card>
                <CardContent className="p-5">
                  <div className="flex items-center gap-2">
                    <Store className="h-4 w-4 text-forest-700" />
                    <h2 className="text-sm font-semibold text-ink-900">Fair price shop</h2>
                  </div>
                  <p className="mt-2 text-sm font-medium text-ink-900">{SAMPLE_RATION.shop.name}</p>
                  <p className="mt-0.5 flex items-start gap-1.5 text-xs text-ink-500">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {SAMPLE_RATION.shop.address}
                  </p>
                  <div className="mt-3 space-y-1.5 text-xs text-ink-600">
                    <p className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-ink-400" /> {SAMPLE_RATION.shop.timings}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Receipt className="h-3.5 w-3.5 text-ink-400" /> {SAMPLE_RATION.shop.contact}
                    </p>
                  </div>
                  <div className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <CalendarClock className="h-3.5 w-3.5" /> Next reminder
                    </p>
                    <p className="mt-1">
                      {formatDate(SAMPLE_RATION.reminderDate)} · {daysUntil(SAMPLE_RATION.reminderDate)} days left.
                      Last collected: {formatDate(SAMPLE_RATION.lastCollectedOn)}.
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <h2 className="text-sm font-semibold text-ink-900">Reported issues</h2>
                  {rationRequests.length === 0 ? (
                    <p className="mt-2 text-xs text-ink-500">No ration issues reported.</p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {rationRequests.map((request) => (
                        <li key={request.id} className="rounded-xl border border-ink-900/10 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-medium text-ink-900">{request.reference}</p>
                            <ServiceStatusBadge status={request.status} />
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs text-ink-500">{request.details}</p>
                          <p className="mt-1 text-[11px] text-ink-400">{formatDateTime(request.createdAt)}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
                  ) : (
            <Card>
              <CardContent className="p-6">
                <EmptyState
                  icon={ShoppingBasket}
                  title="No ration card linked"
                  description="Your ration card, entitlement and fair price shop details will appear here once your account is linked. You can still report a problem at the shop."
                  action={
                    <Button size="sm" variant="outline" onClick={() => setIssueOpen(true)}>
                      <AlertTriangle /> Report an issue
                    </Button>
                  }
                />
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="lpg" className="space-y-4">
          {linkedUtilities.lpg ? (
          <div className="grid gap-4 lg:grid-cols-[1.4fr_0.9fr]">
            <Card>
              <CardContent className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-800">
                      <Flame className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="text-base font-semibold text-ink-900">LPG connection</h2>
                      <p className="font-mono text-xs text-ink-500">{SAMPLE_LPG.connectionMasked}</p>
                      <p className="mt-1 text-xs text-ink-500">
                        {SAMPLE_LPG.provider} · consumer {SAMPLE_LPG.consumerNumberMasked}
                      </p>
                    </div>
                  </div>
                  <Badge variant={SAMPLE_LPG.subsidyStatus === 'linked' ? 'success' : 'warning'}>
                    Subsidy {SAMPLE_LPG.subsidyStatus}
                  </Badge>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl bg-paper p-3">
                    <p className="text-[11px] text-ink-500">Last refill</p>
                    <p className="mt-0.5 text-sm font-semibold text-ink-900">
                      {SAMPLE_LPG.lastRefill ? formatDate(SAMPLE_LPG.lastRefill.deliveredOn ?? '') : 'No refill yet'}
                    </p>
                    <p className="text-[11px] text-ink-500">
                      {SAMPLE_LPG.lastRefill ? `₹${SAMPLE_LPG.lastRefill.amount}` : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-paper p-3">
                    <p className="text-[11px] text-ink-500">Next refill estimate</p>
                    <p className="mt-0.5 text-sm font-semibold text-ink-900">
                      {formatDate(SAMPLE_LPG.estimatedNextRefill)}
                    </p>
                    <p className="text-[11px] text-ink-500">{daysUntil(SAMPLE_LPG.estimatedNextRefill)} days away</p>
                  </div>
                  <div className="rounded-xl bg-paper p-3">
                    <p className="text-[11px] text-ink-500">Cylinders per year</p>
                    <p className="mt-0.5 text-sm font-semibold text-ink-900">{SAMPLE_LPG.cylindersPerYear}</p>
                    <p className="text-[11px] text-ink-500">Yearly entitlement</p>
                  </div>
                </div>

                {lastBookingRef ? (
                  <div className="mt-4 flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-xs text-green-900">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Booking <strong>{lastBookingRef}</strong> is confirmed. The distributor will contact
                      you to schedule delivery.
                    </span>
                  </div>
                ) : null}

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button onClick={() => setBookingOpen(true)} disabled={booking}>
                    <Truck /> Book a cylinder
                  </Button>
                  <Button asChild variant="outline">
                    <a href="https://www.ebharatgas.com/" target="_blank" rel="noreferrer noopener">
                      Official provider site <ExternalLink />
                    </a>
                  </Button>
                </div>
                <p className="mt-2 text-[11px] text-ink-400">
                  Booking updates are recorded in your account. Your connection record is kept separate
                  from the household answers used in eligibility checks.
                </p>

                <h3 className="mt-5 text-sm font-semibold text-ink-900">Booking history</h3>
                {lpgRequests.length === 0 ? (
                  <EmptyState
                    className="mt-2 border-0 bg-paper py-6"
                    icon={Package}
                    title="No bookings yet"
                    description="Book a refill to see the request history and status."
                    action={
                      <Button size="sm" onClick={() => setBookingOpen(true)}>
                        Book a cylinder
                      </Button>
                    }
                  />
                ) : (
                  <ul className="mt-2 space-y-2">
                    {lpgRequests.map((request) => (
                      <li
                        key={request.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-900/10 p-3"
                      >
                        <div>
                          <p className="text-xs font-semibold text-ink-900">{request.reference}</p>
                          <p className="text-[11px] text-ink-500">
                            {formatDateTime(request.createdAt)} · {request.details}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {request.amount ? <span className="text-xs font-medium">₹{request.amount}</span> : null}
                          <ServiceStatusBadge status={request.status} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <div className="space-y-4">
              <Card>
                <CardContent className="p-5">
                  <h2 className="text-sm font-semibold text-ink-900">Refill reminders</h2>
                  <div className="mt-3 space-y-3 text-xs">
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                        <CalendarClock className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="font-medium text-ink-900">Estimated refill date</p>
                        <p className="mt-0.5 text-ink-500">
                          {formatDate(SAMPLE_LPG.estimatedNextRefill)} — based on typical household use.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-forest-50 text-forest-700">
                        <Info className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="font-medium text-ink-900">Refill reminder</p>
                        <p className="mt-0.5 text-ink-500">
                          A notification will appear in the Notification Centre when you book.
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="rounded-2xl border border-ink-900/10 bg-white p-4">
                <p className="text-sm font-semibold text-ink-900">Need a new connection?</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-500">
                  The PM Ujjwala preliminary check may apply to your profile.
                </p>
                <Link to="/app/schemes/pm-ujjwala" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-forest-800 hover:underline">
                  Check Ujjwala <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </div>
                  ) : (
            <Card>
              <CardContent className="p-6">
                <EmptyState
                  icon={Flame}
                  title="No LPG connection linked"
                  description="Your connection and refill history will appear here once your account is linked. You can still request a refill."
                  action={
                    <Button size="sm" variant="outline" onClick={() => setBookingOpen(true)} disabled={booking}>
                      <Truck /> Book a cylinder
                    </Button>
                  }
                />
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <Card>
        <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-ink-900">All service requests</h2>
            <p className="mt-0.5 text-xs text-ink-500">
              Bookings and reports created from your account.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/app/activity">Open My Actions <ArrowRight /></Link>
          </Button>
        </CardContent>
      </Card>

      <Dialog open={bookingOpen} onOpenChange={setBookingOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Book an LPG refill?</DialogTitle>
            <DialogDescription>
              Confirm the refill request. {SAMPLE_LPG.provider} will contact you to schedule delivery.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-2 rounded-xl bg-paper p-4 text-xs text-ink-600">
            <p className="flex justify-between"><span>Connection</span><span className="font-medium">{SAMPLE_LPG.connectionMasked}</span></p>
            <p className="flex justify-between"><span>Estimated amount</span><span className="font-medium">₹{SAMPLE_LPG.lastRefill?.amount ?? 905}</span></p>
            <p className="flex justify-between"><span>Delivery area</span><span className="font-medium">Anna Nagar, Madurai</span></p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBookingOpen(false)} disabled={booking}>
              Cancel
            </Button>
            <Button onClick={() => void book()} disabled={booking}>
              {booking ? <Loader2 className="animate-spin" /> : <Truck />}
              {booking ? 'Creating request…' : 'Confirm booking'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={issueOpen} onOpenChange={setIssueOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report a ration issue</DialogTitle>
            <DialogDescription>
              Describe the problem. It is recorded with your service requests and appears in My Actions.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4">
            <Label htmlFor="ration-issue">What happened?</Label>
            <Textarea
              id="ration-issue"
              className="mt-1.5"
              value={issueText}
              onChange={(event) => setIssueText(event.target.value)}
              placeholder="e.g. The shop opened late and the rice quantity was short this month."
              aria-invalid={Boolean(issueError)}
            />
            {issueError ? <p className="mt-1 text-xs text-red-700">{issueError}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIssueOpen(false)} disabled={issueSending}>
              Cancel
            </Button>
            <Button onClick={() => void sendRationIssue()} disabled={issueSending}>
              {issueSending ? <Loader2 className="animate-spin" /> : <AlertTriangle />}
              {issueSending ? 'Reporting…' : 'Report issue'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
