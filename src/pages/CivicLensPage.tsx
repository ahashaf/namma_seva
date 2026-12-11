import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ImagePlus,
  Loader2,
  MapPin,
  Mic,
  Pencil,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import { PageHeader } from '../components/shared/PageHeader'
import { DemoNotice } from '../components/shared/DemoBadge'
import { GrievanceStatusBadge } from '../components/shared/StatusBadge'
import { StatusTimeline } from '../components/shared/Timeline'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Badge } from '../components/ui/badge'
import { Input, Textarea } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Select } from '../components/ui/select'
import { Progress } from '../components/ui/progress'
import { Alert, AlertDescription, AlertTitle } from '../components/ui/alert'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog'
import { useAppStore } from '../store/useAppStore'
import { analyzeCivicImage } from '../services/grievances.service'
import { GRIEVANCE_CATEGORY_LABELS } from '../mocks/grievances'
import { cn } from '../lib/utils'
import type { AiVisionAnalysis, Grievance, GrievanceCategory, Priority } from '../types'

const STEPS = [
  { id: 1, label: 'Photo' },
  { id: 2, label: 'Describe' },
  { id: 3, label: 'Location' },
  { id: 4, label: 'Analysis' },
  { id: 5, label: 'Review' },
]

const SAMPLES: { category: GrievanceCategory; url: string; label: string; description: string }[] = [
  {
    category: 'garbage',
    url: '/images/civic-garbage.jpg',
    label: 'Garbage near a public bin',
    description: 'Household waste has been piling up near the street bin and has not been collected.',
  },
  {
    category: 'road',
    url: '/images/civic-pothole.jpg',
    label: 'Pothole on a school road',
    description: 'A large pothole has formed near the school gate and two-wheelers swerve to avoid it.',
  },
  {
    category: 'streetlight',
    url: '/images/civic-streetlight.jpg',
    label: 'Streetlight not working',
    description: 'The street light near the bus stop has not worked for several days.',
  },
  {
    category: 'water',
    url: '/images/civic-water.jpg',
    label: 'Water leaking on the street',
    description: 'Water is leaking from a pipeline joint and flowing across the pavement.',
  },
]

function readImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('The image could not be read.'))
    reader.onload = () => {
      const image = new Image()
      image.onerror = () => reject(new Error('The image could not be read.'))
      image.onload = () => {
        const maxSide = 900
        const scale = Math.min(1, maxSide / Math.max(image.width, image.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(image.width * scale)
        canvas.height = Math.round(image.height * scale)
        const context = canvas.getContext('2d')
        if (!context) {
          resolve(String(reader.result))
          return
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.72))
      }
      image.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

export function CivicLensPage() {
  const [searchParams] = useSearchParams()
  const citizen = useAppStore((state) => state.citizen)
  const grievances = useAppStore((state) => state.grievances)
  const submitGrievance = useAppStore((state) => state.submitGrievance)

  const initialCategory = (searchParams.get('category') as GrievanceCategory | null) ?? 'garbage'

  const [step, setStep] = useState(1)
  const [photo, setPhoto] = useState<{ url: string; name: string } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<GrievanceCategory>(initialCategory)
  const [location, setLocation] = useState({
    address: '',
    ward: '',
    city: citizen.district || 'Madurai',
    district: citizen.district || 'Madurai',
  })
  const [analysis, setAnalysis] = useState<AiVisionAnalysis | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisNonce, setAnalysisNonce] = useState(0)
  const [title, setTitle] = useState('')
  const [reviewText, setReviewText] = useState('')
  const [priority, setPriority] = useState<Priority>('medium')
  const [submitting, setSubmitting] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [result, setResult] = useState<Grievance | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [listening, setListening] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const analysisRun = useRef(false)

  const availableDocs = useAppStore((state) => state.documents)

  useEffect(() => {
    if (step === 4 && !analysisRun.current) {
      analysisRun.current = true
      setAnalyzing(true)
      analyzeCivicImage({
        fileName: photo?.name,
        description,
        categoryHint: category,
      })
        .then((next) => {
          const duplicate = grievances.find(
            (item) =>
              item.category === next.suggestedCategory &&
              item.location.ward.toLowerCase() === location.ward.trim().toLowerCase() &&
              item.status !== 'resolved' &&
              item.location.ward,
          )
          setAnalysis(duplicate ? { ...next, duplicateOf: duplicate.reference } : next)
          setPriority(next.severity)
          setTitle(
            next.suggestedCategory === 'garbage'
              ? 'Garbage accumulation on the street'
              : next.suggestedCategory === 'road'
                ? 'Pothole on the road'
                : next.suggestedCategory === 'streetlight'
                  ? 'Streetlight not working'
                  : 'Water leakage on the street',
          )
          setReviewText(
            `Issue: ${description.trim()}\n\nObservation: ${next.summary}\n\nLocation: ${location.address}, ${location.ward}, ${location.city}.\n\nRequested action: Inspect and resolve the issue at the earliest.`,
          )
        })
        .catch(() => {
          analysisRun.current = false
          toast.error('Image analysis failed', { description: 'Please try the analysis again.' })
        })
        .finally(() => setAnalyzing(false))
    }
  }, [step, photo?.name, description, category, grievances, location, analysisNonce])

  const selectSample = (sample: (typeof SAMPLES)[number]) => {
    setPhoto({ url: sample.url, name: sample.label })
    setCategory(sample.category)
    setDescription(sample.description)
    setAnalysis(null)
    analysisRun.current = false
    setUploadProgress(100)
    toast.success('Sample photo selected', {
      description: 'This is a demo photo for the complaint preview.',
    })
  }

  const handleFile = async (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Choose an image file', { description: 'PNG, JPEG or WebP is supported.' })
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error('Image is too large', { description: 'Choose a file smaller than 8 MB.' })
      return
    }
    setUploading(true)
    setUploadProgress(10)
    const timer = window.setInterval(() => {
      setUploadProgress((value) => (value >= 90 ? value : value + 12))
    }, 120)
    try {
      const dataUrl = await readImageFile(file)
      setPhoto({ url: dataUrl, name: file.name })
      setAnalysis(null)
      analysisRun.current = false
      setUploadProgress(100)
      toast.success('Photo ready', {
        description: 'The image stays in your browser and is not uploaded to a server.',
      })
    } catch (error) {
      toast.error('Could not read the image', {
        description: error instanceof Error ? error.message : 'Try another file.',
      })
    } finally {
      window.clearInterval(timer)
      setUploading(false)
    }
  }

  const validateDescription = () => {
    const next: Record<string, string> = {}
    if (description.trim().length < 15) {
      next.description = 'Describe the issue in at least 15 characters so the officer can act.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const validateLocation = () => {
    const next: Record<string, string> = {}
    if (!location.address.trim()) next.address = 'Enter a street or landmark.'
    if (!location.ward.trim()) next.ward = 'Enter a ward or area name.'
    if (!location.city.trim()) next.city = 'Enter the city or town.'
    if (!location.district.trim()) next.district = 'Enter the district.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const useDemoLocation = () => {
    setLocation({
      address: '3rd Cross Street, Anna Nagar',
      ward: 'Ward 12',
      city: 'Madurai',
      district: 'Madurai',
    })
    setErrors({})
    toast.success('Demo location added', {
      description: 'The coordinates are illustrative and not from GPS.',
    })
  }

  const goNext = () => {
    if (step === 1 && !photo) {
      toast.error('Add a photo first', { description: 'Upload an image or pick a sample photo.' })
      return
    }
    if (step === 2 && !validateDescription()) return
    if (step === 3 && !validateLocation()) return
    if (step === 5) {
      setConfirmOpen(true)
      return
    }
    setStep((value) => Math.min(5, value + 1))
  }

  const simulateVoice = () => {
    if (listening) return
    setListening(true)
    window.setTimeout(() => {
      setDescription((current) =>
        current
          ? current
          : 'The garbage bin near our street has not been cleared for four days. Waste is spreading on the footpath and there is a bad smell.',
      )
      setListening(false)
      toast.info('Simulated voice description added.')
    }, 1500)
  }

  const submit = async () => {
    if (!photo) return
    setSubmitting(true)
    try {
      const grievance = await submitGrievance({
        category,
        title,
        description: reviewText,
        location: {
          address: location.address,
          ward: location.ward,
          city: location.city,
          district: location.district,
          lat: 9.9252,
          lng: 78.1198,
        },
        photoUrl: photo.url,
        photoLabel: photo.name,
        analysis: analysis ?? undefined,
        priority,
      })
      setResult(grievance)
      setConfirmOpen(false)
      setStep(6)
      toast.success('Complaint submitted (demo)', {
        description: `Reference ${grievance.reference}. It is now in the ward queue.`,
      })
    } catch {
      toast.error('Submission failed', {
        description: 'The demo grievance service could not save the complaint. Try again.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const restart = () => {
    setStep(1)
    setPhoto(null)
    setDescription('')
    setAnalysis(null)
    setTitle('')
    setReviewText('')
    setErrors({})
    setResult(null)
    setUploadProgress(0)
    analysisRun.current = false
  }

  if (step === 6 && result) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="rounded-2xl border border-green-200 bg-green-50 p-6 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-700 text-white">
            <CheckCircle2 className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-green-950">Complaint submitted</h1>
          <p className="mt-1 text-sm text-green-900/80">
            Reference <span className="font-semibold">{result.reference}</span> · demo grievance
            saved to the shared municipal queue.
          </p>
          <div className="mt-3 inline-flex items-center gap-2">
            <GrievanceStatusBadge status={result.status} />
            <Badge variant="outline">{GRIEVANCE_CATEGORY_LABELS[result.category]}</Badge>
          </div>
        </div>

        <Card>
          <CardContent className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-ink-900">{result.title}</h2>
                <p className="mt-0.5 text-xs text-ink-500">
                  {result.location.address}, {result.location.ward}, {result.location.city}
                </p>
              </div>
              <Badge variant="muted">Assigned department: {result.department}</Badge>
            </div>
            <img
              src={result.photoUrl}
              alt={result.photoLabel ?? 'Complaint evidence'}
              className="mt-4 max-h-64 w-full rounded-xl object-cover"
            />
            <div className="mt-5">
              <h3 className="mb-3 text-sm font-semibold text-ink-900">Status timeline</h3>
              <StatusTimeline status={result.status} timeline={result.timeline} />
            </div>
            <Alert variant="warning" className="mt-4">
              <ShieldAlert className="h-4 w-4" />
              <div>
                <AlertTitle>About this demo complaint</AlertTitle>
                <AlertDescription>
                  It is visible in the citizen activity tracker and the municipal officer console. No
                  real municipal system received it. Image analysis does not prove photo authenticity.
                </AlertDescription>
              </div>
            </Alert>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button asChild className="flex-1">
            <Link to="/app/activity">
              <ClipboardCheck /> Track in My Activity
            </Link>
          </Button>
          <Button asChild variant="outline" className="flex-1">
            <Link to="/officer/queue">See it in the officer console</Link>
          </Button>
          <Button variant="outline" onClick={restart}>
            <RotateCcw /> Report another
          </Button>
        </div>

        <DemoNotice>
          Your complaint and photo are stored only in this browser's demo state ({' '}
          {availableDocs.length} document records also stay local). Officers see the same demo data.
        </DemoNotice>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="AI Civic Lens"
        title="Report a civic issue"
        description="Add a photo, confirm the location and review an AI-assisted complaint before you submit it."
        actions={
          <Badge variant="amber" className="h-fit">
            Simulated image analysis
          </Badge>
        }
      />

      <ol className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar" aria-label="Report steps">
        {STEPS.map((item) => {
          const active = step === item.id
          const done = step > item.id
          return (
            <li key={item.id} className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={item.id > step}
                onClick={() => (item.id < step ? setStep(item.id) : undefined)}
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-semibold transition',
                  active
                    ? 'border-forest-700 bg-forest-700 text-white'
                    : done
                      ? 'border-forest-200 bg-forest-50 text-forest-800'
                      : 'border-ink-900/10 bg-white text-ink-400',
                )}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : <span>{item.id}</span>}
                {item.label}
              </button>
            </li>
          )
        })}
      </ol>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_0.8fr]">
        <Card>
          <CardContent className="p-5 sm:p-6">
            {step === 1 ? (
              <section aria-labelledby="photo-title" className="space-y-4">
                <div>
                  <h2 id="photo-title" className="text-lg font-semibold">
                    Add a photo of the issue
                  </h2>
                  <p className="mt-1 text-sm text-ink-500">
                    Upload your own image or use one of the demo photos. The image stays in your
                    browser.
                  </p>
                </div>

                {photo ? (
                  <div className="overflow-hidden rounded-2xl border border-ink-900/10">
                    <div className="relative">
                      <img src={photo.url} alt="Complaint preview" className="max-h-72 w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          setPhoto(null)
                          setAnalysis(null)
                          analysisRun.current = false
                          setUploadProgress(0)
                        }}
                        className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-ink-700 shadow-sm hover:bg-white"
                        aria-label="Remove photo"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                      <p className="truncate text-xs text-ink-600">{photo.name}</p>
                      <Badge variant="success">Photo ready</Badge>
                    </div>
                  </div>
                ) : (
                  <div
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault()
                      void handleFile(event.dataTransfer.files?.[0])
                    }}
                    className="rounded-2xl border-2 border-dashed border-ink-900/15 bg-paper/60 p-6 text-center"
                  >
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-forest-700 shadow-sm">
                      <Upload className="h-5 w-5" />
                    </span>
                    <p className="mt-3 text-sm font-medium text-ink-900">Drop a photo here</p>
                    <p className="mt-0.5 text-xs text-ink-500">JPEG, PNG or WebP up to 8 MB</p>
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => fileRef.current?.click()}>
                      <ImagePlus /> Choose photo
                    </Button>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => void handleFile(event.target.files?.[0])}
                    />
                  </div>
                )}

                {uploading ? (
                  <div>
                    <div className="flex items-center justify-between text-xs text-ink-500">
                      <span>Preparing preview…</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <Progress value={uploadProgress} className="mt-1.5" />
                  </div>
                ) : null}

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                    Or use a demo photo
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {SAMPLES.map((sample) => (
                      <button
                        key={sample.category}
                        type="button"
                        onClick={() => selectSample(sample)}
                        className={cn(
                          'overflow-hidden rounded-xl border-2 text-left transition',
                          photo?.url === sample.url
                            ? 'border-forest-700'
                            : 'border-transparent hover:border-forest-200',
                        )}
                      >
                        <img src={sample.url} alt="" className="h-20 w-full object-cover" />
                        <span className="block px-2 py-1.5 text-[10px] font-medium leading-tight text-ink-700">
                          {sample.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <Alert variant="neutral">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <AlertDescription>
                    Image analysis identifies visible conditions only. It does not verify the photo's
                    location, date or authenticity.
                  </AlertDescription>
                </Alert>
              </section>
            ) : null}

            {step === 2 ? (
              <section aria-labelledby="describe-title" className="space-y-4">
                <div>
                  <h2 id="describe-title" className="text-lg font-semibold">
                    Describe the problem
                  </h2>
                  <p className="mt-1 text-sm text-ink-500">
                    Write in English, Tamil or a mix. Include how long the issue has existed.
                  </p>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="civic-description">What is the issue?</Label>
                    <Button size="sm" variant="outline" onClick={simulateVoice} aria-pressed={listening}>
                      {listening ? <Loader2 className="animate-spin" /> : <Mic />}
                      {listening ? 'Listening…' : 'Voice (demo)'}
                    </Button>
                  </div>
                  <Textarea
                    id="civic-description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    className="mt-1.5"
                    placeholder="e.g. Our street garbage has not been collected for four days. Waste is blocking the footpath."
                    aria-invalid={Boolean(errors.description)}
                  />
                  <div className="mt-1 flex items-center justify-between">
                    {errors.description ? (
                      <p className="text-xs text-red-700">{errors.description}</p>
                    ) : (
                      <p className="text-[11px] text-ink-400">Minimum 15 characters</p>
                    )}
                    <span className="text-[11px] text-ink-400">{description.trim().length}</span>
                  </div>
                </div>
                <div>
                  <Label htmlFor="civic-category">Issue category</Label>
                  <Select
                    id="civic-category"
                    className="mt-1.5"
                    value={category}
                    onChange={(event) => {
                      setCategory(event.target.value as GrievanceCategory)
                      setAnalysis(null)
                      analysisRun.current = false
                    }}
                  >
                    {Object.entries(GRIEVANCE_CATEGORY_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                  <p className="mt-1 text-[11px] text-ink-400">
                    You can change the category after the image analysis if needed.
                  </p>
                </div>
              </section>
            ) : null}

            {step === 3 ? (
              <section aria-labelledby="location-title" className="space-y-4">
                <div>
                  <h2 id="location-title" className="text-lg font-semibold">
                    Confirm the location
                  </h2>
                  <p className="mt-1 text-sm text-ink-500">
                    Enter a landmark and ward. This demo does not use GPS tracking.
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Label htmlFor="address">Street or landmark</Label>
                    <Input
                      id="address"
                      className="mt-1.5"
                      value={location.address}
                      onChange={(event) => setLocation({ ...location, address: event.target.value })}
                      placeholder="e.g. 3rd Cross Street, near the water tank"
                      aria-invalid={Boolean(errors.address)}
                    />
                    {errors.address ? <p className="mt-1 text-xs text-red-700">{errors.address}</p> : null}
                  </div>
                  <div>
                    <Label htmlFor="ward">Ward or area</Label>
                    <Input
                      id="ward"
                      className="mt-1.5"
                      value={location.ward}
                      onChange={(event) => setLocation({ ...location, ward: event.target.value })}
                      placeholder="e.g. Ward 12"
                      aria-invalid={Boolean(errors.ward)}
                    />
                    {errors.ward ? <p className="mt-1 text-xs text-red-700">{errors.ward}</p> : null}
                  </div>
                  <div>
                    <Label htmlFor="city">City or town</Label>
                    <Input
                      id="city"
                      className="mt-1.5"
                      value={location.city}
                      onChange={(event) => setLocation({ ...location, city: event.target.value })}
                      aria-invalid={Boolean(errors.city)}
                    />
                    {errors.city ? <p className="mt-1 text-xs text-red-700">{errors.city}</p> : null}
                  </div>
                  <div>
                    <Label htmlFor="district">District</Label>
                    <Input
                      id="district"
                      className="mt-1.5"
                      value={location.district}
                      onChange={(event) => setLocation({ ...location, district: event.target.value })}
                      aria-invalid={Boolean(errors.district)}
                    />
                    {errors.district ? <p className="mt-1 text-xs text-red-700">{errors.district}</p> : null}
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={useDemoLocation}>
                  <MapPin /> Use demo location
                </Button>
                <div className="relative overflow-hidden rounded-xl border border-ink-900/10 bg-forest-50 p-4">
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 opacity-40 [background-image:linear-gradient(#0d948855_1px,transparent_1px),linear-gradient(90deg,#0d948855_1px,transparent_1px)] [background-size:28px_28px]"
                  />
                  <div className="relative flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest-700 text-white shadow-sm">
                      <MapPin className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-ink-900">
                        {location.address || 'Location not set yet'}
                      </p>
                      <p className="text-xs text-ink-600">
                        {[location.ward, location.city, location.district].filter(Boolean).join(', ')}
                      </p>
                    </div>
                  </div>
                  <p className="relative mt-2 text-[10px] text-ink-500">
                    Illustrative map area · demo coordinates 9.9252, 78.1198
                  </p>
                </div>
              </section>
            ) : null}

            {step === 4 ? (
              <section aria-labelledby="analysis-title" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 id="analysis-title" className="text-lg font-semibold">
                      Simulated AI analysis
                    </h2>
                    <p className="mt-1 text-sm text-ink-500">
                      A mock vision model suggests a condition, category and authority.
                    </p>
                  </div>
                  <Badge variant="amber">Mock vision</Badge>
                </div>

                {analyzing ? (
                  <div className="rounded-2xl border border-ink-900/10 bg-paper p-6 text-center">
                    <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white text-emeraldteal-700 shadow-sm">
                      <ScanLine className="h-6 w-6 animate-pulse" />
                    </span>
                    <p className="mt-3 text-sm font-medium text-ink-900">Analysing the photo…</p>
                    <p className="mt-1 text-xs text-ink-500">
                      Checking visible conditions and matching the demo complaint categories.
                    </p>
                    <div className="mx-auto mt-4 max-w-xs space-y-2">
                      <div className="h-2 animate-pulse rounded-full bg-ink-900/10" />
                      <div className="h-2 w-4/5 animate-pulse rounded-full bg-ink-900/10" />
                      <div className="h-2 w-3/5 animate-pulse rounded-full bg-ink-900/10" />
                    </div>
                  </div>
                ) : analysis ? (
                  <>
                    <div className="rounded-xl border border-emeraldteal-200 bg-emeraldteal-50 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-emeraldteal-900">
                            {analysis.detectedCondition}
                          </p>
                          <p className="text-xs text-emeraldteal-800/80">
                            Suggested department: {analysis.suggestedDepartment}
                          </p>
                        </div>
                        <Badge variant="teal">{Math.round(analysis.confidence * 100)}% confidence</Badge>
                      </div>
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-[11px] text-emeraldteal-900/80">
                          <span>Model confidence</span>
                          <span>{analysis.confidence < 0.85 ? 'Moderate — please review' : 'Fairly confident'}</span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/70">
                          <div
                            className="h-full rounded-full bg-emeraldteal-600"
                            style={{ width: `${analysis.confidence * 100}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {analysis.duplicateOf ? (
                      <Alert variant="warning">
                        <ShieldAlert className="h-4 w-4 shrink-0" />
                        <div>
                          <AlertTitle>Possible duplicate detected</AlertTitle>
                          <AlertDescription>
                            A similar open complaint exists in this ward ({analysis.duplicateOf}). You can
                            still submit, but the officer may merge the reports.
                          </AlertDescription>
                        </div>
                      </Alert>
                    ) : null}

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="analysis-category">Confirm the category</Label>
                        <Select
                          id="analysis-category"
                          className="mt-1.5"
                          value={category}
                          onChange={(event) => setCategory(event.target.value as GrievanceCategory)}
                        >
                          {Object.entries(GRIEVANCE_CATEGORY_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="analysis-priority">Priority</Label>
                        <Select
                          id="analysis-priority"
                          className="mt-1.5"
                          value={priority}
                          onChange={(event) => setPriority(event.target.value as Priority)}
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </Select>
                      </div>
                    </div>

                    <div className="rounded-xl bg-paper p-4 text-sm leading-relaxed text-ink-700">
                      {analysis.summary}
                    </div>

                    <Alert variant="warning">
                      <ShieldAlert className="h-4 w-4 shrink-0" />
                      <AlertDescription>{analysis.limitations}</AlertDescription>
                    </Alert>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        analysisRun.current = false
                        setAnalysis(null)
                        setAnalysisNonce((value) => value + 1)
                      }}
                    >
                      <RotateCcw /> Run analysis again
                    </Button>
                  </>
                ) : (
                  <Alert variant="danger">
                    <ShieldAlert className="h-4 w-4" />
                    <div>
                      <AlertTitle>Analysis did not complete</AlertTitle>
                      <AlertDescription>
                        Try again or continue with your own description. The complaint can still be
                        submitted.
                      </AlertDescription>
                    </div>
                  </Alert>
                )}
              </section>
            ) : null}

            {step === 5 ? (
              <section aria-labelledby="review-title" className="space-y-4">
                <div>
                  <h2 id="review-title" className="text-lg font-semibold">
                    Review your complaint
                  </h2>
                  <p className="mt-1 text-sm text-ink-500">
                    Edit the generated content. You are responsible for what is submitted.
                  </p>
                </div>
                <div className="flex gap-3 rounded-xl border border-ink-900/10 p-3">
                  {photo ? (
                    <img src={photo.url} alt="Complaint evidence" className="h-20 w-24 rounded-lg object-cover" />
                  ) : null}
                  <div className="min-w-0 text-xs">
                    <p className="flex items-center gap-1.5 font-medium text-ink-800">
                      <MapPin className="h-3.5 w-3.5" />
                      {location.address || 'No address'}, {location.ward}
                    </p>
                    <p className="mt-0.5 text-ink-500">
                      {location.city}, {location.district}
                    </p>
                    <p className="mt-1 text-ink-500">Suggested department: {analysis?.suggestedDepartment ?? 'Ward office'}</p>
                  </div>
                </div>
                <div>
                  <Label htmlFor="complaint-title">Complaint title</Label>
                  <Input
                    id="complaint-title"
                    className="mt-1.5"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="complaint-description">
                    <span className="flex items-center gap-1.5">
                      Complaint description <Pencil className="h-3 w-3 text-ink-400" />
                    </span>
                  </Label>
                  <Textarea
                    id="complaint-description"
                    className="mt-1.5 min-h-[180px]"
                    value={reviewText}
                    onChange={(event) => setReviewText(event.target.value)}
                  />
                </div>
                <DemoNotice>
                  This complaint will appear in the officer queue with your demo name and the attached
                  photo. It is not sent to a real municipality.
                </DemoNotice>
              </section>
            ) : null}

            <div className="mt-6 flex flex-col-reverse gap-2 border-t border-ink-900/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <Button
                variant="ghost"
                onClick={() => (step === 1 ? undefined : setStep((value) => value - 1))}
                disabled={step === 1}
              >
                <ArrowLeft /> Back
              </Button>
              <Button size="lg" onClick={goNext} disabled={analyzing || uploading}>
                {step === 5 ? (
                  <>
                    <Sparkles /> Submit complaint
                  </>
                ) : (
                  <>
                    Continue <ArrowRight />
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        <aside className="space-y-4">
          <Card>
            <CardContent className="p-4">
              <h2 className="text-sm font-semibold text-ink-900">What happens next</h2>
              <ol className="mt-3 space-y-3">
                {[
                  { title: 'You review and submit', body: 'Nothing is sent until you confirm the final complaint.' },
                  { title: 'Ward queue receives it', body: 'The complaint appears in the municipal officer console with your photo.' },
                  { title: 'Status updates reach you', body: 'Every officer change adds a timeline entry in My Activity.' },
                  { title: 'You confirm the fix', body: 'Confirm the resolution or reopen the complaint if the issue returns.' },
                ].map((item, index) => (
                  <li key={item.title} className="flex gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-forest-700 text-[10px] font-bold text-white">
                      {index + 1}
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-ink-900">{item.title}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-ink-500">{item.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
            <p className="flex items-center gap-1.5 text-xs font-semibold">
              <ShieldAlert className="h-3.5 w-3.5" /> Honest AI limits
            </p>
            <p className="mt-1 text-[11px] leading-relaxed">
              The analysis is simulated, may be wrong, and cannot establish that a photo is genuine or
              current. Always review the suggested category and text.
            </p>
          </div>
          <DemoNotice />
        </aside>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit this complaint?</DialogTitle>
            <DialogDescription>
              It will be added to the shared demo queue for {location.ward || 'your ward'}. You can
              track and reopen it later from My Activity.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-2 rounded-xl bg-paper p-4 text-xs text-ink-600">
            <p className="font-semibold text-ink-900">{title}</p>
            <p>{GRIEVANCE_CATEGORY_LABELS[category]} · {priority} priority</p>
            <p>{location.address}, {location.city}</p>
            <p>Photo attached: {photo?.name ?? 'None'}</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={submitting}>
              Keep editing
            </Button>
            <Button onClick={() => void submit()} disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
              {submitting ? 'Submitting…' : 'Confirm and submit'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
