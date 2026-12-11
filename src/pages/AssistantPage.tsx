import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowRight,
  ChevronRight,
  ImagePlus,
  Mic,
  Paperclip,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react'
import { Button } from '../components/ui/button'
import { Badge } from '../components/ui/badge'
import { PageHeader } from '../components/shared/PageHeader'
import { DemoBadge, DemoNotice } from '../components/shared/DemoBadge'
import { ConfirmDialog } from '../components/shared/ConfirmDialog'
import { EligibilityBadge, GrievanceStatusBadge } from '../components/shared/StatusBadge'
import { ErrorState } from '../components/shared/ErrorState'
import { useAppStore } from '../store/useAppStore'
import { getAssistantReply } from '../services/assistant.service'
import { cn, uid } from '../lib/utils'
import type { AssistantCard, ChatMessage } from '../types'

const suggestedQuestions = {
  en: [
    'What government schemes am I eligible for?',
    'What documents do I need for PM Ujjwala?',
    'Our street garbage has not been collected.',
    'I need to book a gas cylinder.',
    'Track my complaint status',
  ],
  ta: [
    'எனக்கு என்ன அரசு உதவிகள் கிடைக்கும்?',
    'பிஎம் உஜ்வலா திட்டத்திற்கு என்ன ஆவணங்கள் தேவை?',
    'எங்கள் தெருவில் குப்பை எடுக்கவில்லை.',
    'எனக்கு எரிவாயு சிலிண்டர் முன்பதிவு செய்ய வேண்டும்.',
    'என் புகார் நிலை என்ன?',
  ],
}

export function AssistantPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const chat = useAppStore((state) => state.chat)
  const addChatMessage = useAppStore((state) => state.addChatMessage)
  const clearChat = useAppStore((state) => state.clearChat)
  const citizen = useAppStore((state) => state.citizen)
  const documents = useAppStore((state) => state.documents)
  const grievances = useAppStore((state) => state.grievances)
  const language = useAppStore((state) => state.language)
  const accessibility = useAppStore((state) => state.citizen.accessibility)

  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [attachment, setAttachment] = useState<{ name: string; url: string } | null>(null)
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const consumedPrompt = useRef(false)

  const documentTypes = documents
    .filter((doc) => doc.status === 'verified' || doc.status === 'available')
    .map((doc) => doc.type)
  const myGrievances = grievances.filter((item) => item.citizenId === citizen.id)

  const send = async (text: string, attachmentName?: string) => {
    const trimmed = text.trim()
    if (!trimmed || thinking) return
    setError(null)
    setThinking(true)

    const userMessage: ChatMessage = {
      id: uid('msg'),
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
      attachmentName,
    }
    addChatMessage(userMessage)
    setInput('')
    setAttachment(null)

    try {
      const response = await getAssistantReply({
        message: trimmed,
        language,
        profile: citizen,
        documentTypes,
        grievances: myGrievances,
        attachmentName,
      })
      addChatMessage({
        id: uid('msg'),
        role: 'assistant',
        content: response.reply,
        createdAt: new Date().toISOString(),
        cards: response.cards,
        suggestions: response.suggestions,
      })
    } catch {
      setError('The demo assistant could not answer. Check the connection and try again.')
      toast.error('Assistant unavailable', { description: 'The mock assistant service failed.' })
    } finally {
      setThinking(false)
    }
  }

  useEffect(() => {
    const prompt = (location.state as { prompt?: string } | null)?.prompt
    if (prompt && !consumedPrompt.current && chat.length === 0) {
      consumedPrompt.current = true
      void send(prompt)
      navigate(location.pathname, { replace: true, state: null })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [chat.length, thinking])

  useEffect(() => {
    return () => {
      if (attachment) URL.revokeObjectURL(attachment.url)
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
    }
  }, [attachment])

  const speak = (text: string, responseLanguage: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      toast.info('Read aloud is not available in this browser.')
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = responseLanguage === 'ta' ? 'ta-IN' : 'en-IN'
    utterance.rate = 0.95
    utterance.onend = () => setSpeakingId(null)
    setSpeakingId('speaking')
    window.speechSynthesis.speak(utterance)
  }

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    setSpeakingId(null)
  }

  const simulateVoice = () => {
    if (listening) return
    setListening(true)
    window.setTimeout(() => {
      setInput(
        language === 'ta'
          ? 'எனக்கு என்ன அரசு உதவிகள் கிடைக்கும்?'
          : 'What government schemes am I eligible for?',
      )
      setListening(false)
      toast.info('Simulated voice input added to the message box.')
    }, 1400)
  }

  const attachImage = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Choose an image file', { description: 'PNG or JPEG works best for the demo.' })
      return
    }
    if (attachment) URL.revokeObjectURL(attachment.url)
    setAttachment({ name: file.name, url: URL.createObjectURL(file) })
    toast.success('Image attached for the demo', {
      description: 'The image stays in your browser. It is not uploaded.',
    })
  }

  const handleClear = () => {
    clearChat()
    setConfirmClear(false)
    setError(null)
    stopSpeaking()
    toast.success('Conversation cleared')
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="AI assistant"
        title="Ask, in the way you speak"
        description="English, Tamil or Tanglish. Answers include structured next actions you can open directly."
        actions={
          <>
            <DemoBadge label="Mock assistant" />
            {chat.length ? (
              <Button variant="outline" size="sm" onClick={() => setConfirmClear(true)}>
                <Trash2 /> Clear chat
              </Button>
            ) : null}
          </>
        }
      />

      <div className="overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-900/10 bg-paper/70 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-700 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink-900">Namma Seva Assistant</p>
              <p className="text-[11px] text-ink-500">
                Rule-based demo responses · no live AI model connected
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="muted">
              {language === 'ta' ? 'தமிழ்' : 'English'} context
            </Badge>
            {speakingId ? (
              <Button size="sm" variant="outline" onClick={stopSpeaking}>
                <Square /> Stop audio
              </Button>
            ) : null}
          </div>
        </div>

        <div className="min-h-[420px] space-y-5 px-4 py-5 sm:px-6" aria-live="polite">
          {chat.length === 0 ? (
            <div className="mx-auto max-w-2xl py-6 text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-50 text-forest-700">
                <Sparkles className="h-6 w-6" />
              </span>
              <h2 className="mt-4 text-lg font-semibold text-ink-900">
                What can I help you with today, {citizen.name.split(' ')[0] || 'citizen'}?
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-ink-500">
                Ask about schemes, documents, ration, LPG or a civic issue. Try one of the questions
                below to see a structured answer.
              </p>
              <div className="mt-5 grid gap-2 text-left sm:grid-cols-2">
                {suggestedQuestions[language].map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() => void send(question)}
                    className={cn(
                      'flex items-center justify-between gap-2 rounded-xl border border-ink-900/10 bg-white px-3.5 py-3 text-sm text-ink-700 transition hover:border-forest-200 hover:bg-paper',
                      language === 'ta' && 'tamil-text',
                    )}
                  >
                    <span>{question}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink-400" />
                  </button>
                ))}
              </div>
              <div className="mt-4">
                <DemoNotice>
                  Responses come from a mock intent engine with the synthetic scheme catalogue. They are
                  not official advice or an approval decision.
                </DemoNotice>
              </div>
            </div>
          ) : null}

          {chat.map((message) => (
            <ChatBubble
              key={message.id}
              message={message}
              onSuggestion={(suggestion) => void send(suggestion)}
              onSpeak={() => speak(message.content, language)}
              speaking={speakingId === 'speaking'}
            />
          ))}

          {thinking ? (
            <div className="flex gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forest-50 text-forest-700">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="rounded-2xl rounded-tl-md border border-ink-900/10 bg-paper px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="flex gap-1">
                    {[0, 1, 2].map((dot) => (
                      <span
                        key={dot}
                        className="h-1.5 w-1.5 animate-bounce-dot rounded-full bg-forest-600"
                        style={{ animationDelay: `${dot * 0.15}s` }}
                      />
                    ))}
                  </span>
                  <span className="text-xs text-ink-500">Checking schemes, documents and demo records…</span>
                </div>
              </div>
            </div>
          ) : null}

          {error ? <ErrorState description={error} onRetry={() => setError(null)} /> : null}
          <div ref={bottomRef} />
        </div>

        <div className="border-t border-ink-900/10 bg-white p-3 sm:p-4">
          {attachment ? (
            <div className="mb-2 flex items-center gap-3 rounded-xl border border-emeraldteal-200 bg-emeraldteal-50 p-2">
              <img src={attachment.url} alt="Attached preview" className="h-12 w-12 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-ink-900">{attachment.name}</p>
                <p className="text-[11px] text-ink-500">Preview only · not uploaded anywhere</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(attachment.url)
                  setAttachment(null)
                }}
                className="rounded-lg p-1.5 text-ink-500 hover:bg-white"
                aria-label="Remove attachment"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : null}
          <div className="flex items-end gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-ink-900/10 text-ink-600 transition hover:bg-paper"
                aria-label="Attach an image"
              >
                <ImagePlus className="h-4 w-4" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => attachImage(event.target.files?.[0])}
              />
              <button
                type="button"
                onClick={simulateVoice}
                className={cn(
                  'flex h-11 w-11 items-center justify-center rounded-xl border transition',
                  listening
                    ? 'border-amber-300 bg-amber-50 text-amber-700 animate-pulse-soft'
                    : 'border-ink-900/10 text-ink-600 hover:bg-paper',
                )}
                aria-label="Simulated voice input"
                aria-pressed={listening}
              >
                <Mic className="h-4 w-4" />
              </button>
            </div>
            <label htmlFor="assistant-input" className="sr-only">
              Message the assistant
            </label>
            <textarea
              id="assistant-input"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  if (attachment) void send(input || 'Please look at this civic issue photo.', attachment.name)
                  else void send(input)
                }
              }}
              rows={1}
              placeholder={
                language === 'ta'
                  ? 'உங்கள் கேள்வியை எழுதுங்கள்…'
                  : 'Ask about schemes, documents, civic issues…'
              }
              className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-ink-900/15 bg-white px-3.5 py-2.5 text-sm text-ink-900 outline-none transition placeholder:text-ink-400 focus:border-emeraldteal-600 focus:ring-2 focus:ring-emeraldteal-600/20"
            />
            <Button
              size="lg"
              onClick={() =>
                attachment ? void send(input || 'Please look at this civic issue photo.', attachment.name) : void send(input)
              }
              disabled={thinking || (!input.trim() && !attachment)}
              aria-label="Send message"
            >
              <Send /> <span className="hidden sm:inline">Send</span>
            </Button>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-400">
            <span className="inline-flex items-center gap-1">
              <Paperclip className="h-3 w-3" /> Image preview supported
            </span>
            <span className="inline-flex items-center gap-1">
              <Volume2 className="h-3 w-3" /> Read aloud {accessibility.voiceReadAloud ? 'on' : 'off'}
            </span>
            <span>Enter to send · Shift + Enter for a new line</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to="/app/schemes">
            Browse schemes <ArrowRight />
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link to="/app/civic">
            Report a civic issue <ArrowRight />
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link to="/app/documents">
            Check documents <ArrowRight />
          </Link>
        </Button>
      </div>

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Clear this conversation?"
        description="The demo chat history in this browser will be removed. Saved schemes and complaints stay."
        confirmLabel="Clear chat"
        tone="danger"
        onConfirm={handleClear}
      />
    </div>
  )
}

function ChatBubble({
  message,
  onSuggestion,
  onSpeak,
  speaking,
}: {
  message: ChatMessage
  onSuggestion: (suggestion: string) => void
  onSpeak: () => void
  speaking: boolean
}) {
  const isUser = message.role === 'user'
  const hasTamil = /[\u0B80-\u0BFF]/.test(message.content)

  return (
    <div className={cn('flex gap-3', isUser && 'flex-row-reverse')}>
      <span
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
          isUser ? 'bg-amber-100 text-amber-800' : 'bg-forest-50 text-forest-700',
        )}
      >
        {isUser ? 'You' : <Sparkles className="h-4 w-4" />}
      </span>
      <div className={cn('max-w-[85%] space-y-2.5', isUser && 'items-end text-right')}>
        <div
          className={cn(
            'inline-block rounded-2xl px-4 py-3 text-sm leading-relaxed',
            hasTamil && 'tamil-text',
            isUser
              ? 'rounded-tr-md bg-forest-700 text-white'
              : 'rounded-tl-md border border-ink-900/10 bg-paper text-ink-800',
          )}
        >
          {message.attachmentName ? (
            <p className="mb-1.5 flex items-center gap-1.5 text-xs opacity-80">
              <Paperclip className="h-3 w-3" /> {message.attachmentName}
            </p>
          ) : null}
          {message.content}
        </div>

        {!isUser ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onSpeak}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-ink-500 hover:bg-paper hover:text-forest-800"
            >
              <Volume2 className="h-3 w-3" /> {speaking ? 'Reading…' : 'Read aloud'}
            </button>
          </div>
        ) : null}

        {message.cards?.map((card) => <AssistantCardView key={card.id} card={card} />)}

        {message.suggestions?.length && !isUser ? (
          <div className="flex flex-wrap gap-1.5">
            {message.suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => onSuggestion(suggestion)}
                className="rounded-full border border-ink-900/15 bg-white px-2.5 py-1.5 text-[11px] text-ink-600 transition hover:border-forest-300 hover:text-forest-800"
              >
                {suggestion}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function AssistantCardView({ card }: { card: AssistantCard }) {
  return (
    <div className="w-full rounded-xl border border-ink-900/10 bg-white p-3.5 text-left shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-ink-900">{card.title}</p>
          {card.subtitle ? <p className="text-xs text-ink-500">{card.subtitle}</p> : null}
        </div>
        {card.status === 'eligible' || card.status === 'more-info' || card.status === 'not-met' ? (
          <EligibilityBadge status={card.status} />
        ) : card.status ? (
          <GrievanceStatusBadge status={card.status} />
        ) : card.meta ? (
          <Badge variant="muted">{card.meta}</Badge>
        ) : null}
      </div>
      {card.body ? <p className="mt-2 text-xs leading-relaxed text-ink-600">{card.body}</p> : null}
      {card.items?.length ? (
        <ul className="mt-2 space-y-1">
          {card.items.map((item) => (
            <li key={item} className="flex items-start gap-1.5 text-xs capitalize text-ink-600">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emeraldteal-600" />
              {item}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {card.actions.map((action) => (
          <Button
            key={action.label + action.to}
            asChild
            size="sm"
            variant={action.variant === 'primary' ? 'default' : 'outline'}
          >
            <Link to={action.to}>
              {action.label} <ArrowRight />
            </Link>
          </Button>
        ))}
      </div>
    </div>
  )
}
