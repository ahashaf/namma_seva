import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

/**
 * Web Speech API wrapper used by the voice buttons in the workspace.
 * Uses the browser's own dictation engine; nothing is sent to Namma Seva.
 *
 * Tamil uses the `ta-IN` locale. Tanglish is Tamil written in Latin letters,
 * so it uses `en-IN`; browsers have no Tanglish locale. If a browser rejects
 * `ta-IN`, the hook retries once with `en-IN` so Tamil users still get text.
 */

interface SpeechResultAlternative {
  transcript: string
}

interface SpeechResult {
  readonly isFinal: boolean
  readonly length: number
  0?: SpeechResultAlternative
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number
  readonly results: ArrayLike<SpeechResult>
}

interface SpeechRecognitionErrorLike {
  readonly error?: string
}

interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike

function getRecognition(): SpeechRecognitionConstructor | null {
  const scope = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
  }
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null
}

export function speechInputSupported() {
  return getRecognition() !== null
}

/** Browser locale for each app language. Tanglish has no locale of its own. */
export function speechLocale(language: 'en' | 'ta' | 'tanglish') {
  return language === 'ta' ? 'ta-IN' : 'en-IN'
}

function errorMessage(code: string | undefined) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access is blocked. Allow it in your browser settings and try again.'
    case 'audio-capture':
      return 'No microphone was found. Connect one and try again.'
    case 'network':
      return 'Voice input needs a network connection in this browser.'
    case 'no-speech':
      return 'No speech was heard. Please try again.'
    case 'language-not-supported':
      return 'This browser does not support the selected voice language.'
    default:
      return 'Could not capture that. Please try again or type instead.'
  }
}

const RESTART_DELAY_MS = 260
const MAX_RESTARTS = 40

export function useVoiceDictation(
  language: 'en' | 'ta' | 'tanglish',
  onText: (text: string) => void,
) {
  const [listening, setListening] = useState(false)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const onTextRef = useRef(onText)
  const accumulatedRef = useRef('')
  const stoppedRef = useRef(true)
  const restartCountRef = useRef(0)
  const usedFallbackRef = useRef(false)
  const restartTimerRef = useRef<number | null>(null)
  const languageRef = useRef(language)

  useEffect(() => {
    languageRef.current = language
  }, [language])

  useEffect(() => {
    onTextRef.current = onText
  }, [onText])

  const clearRestartTimer = () => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current)
      restartTimerRef.current = null
    }
  }

  const stop = () => {
    stoppedRef.current = true
    clearRestartTimer()
    const recognition = recognitionRef.current
    recognitionRef.current = null
    if (recognition) {
      try {
        recognition.stop()
      } catch {
        // Already stopped.
      }
    }
    setListening(false)
  }

  /** Builds the full text: earlier sessions + this session's final results. */
  const readTranscript = (sessionBase: string, sessionFinal: string, interim: string) => {
    const parts = [sessionBase, sessionFinal, interim]
      .map((part) => part.trim())
      .filter(Boolean)
    return parts.join(' ')
  }

  const start = (locale: string, fallback: boolean) => {
    const Recognition = getRecognition()
    if (!Recognition) {
      toast.info('Voice input is not supported in this browser.')
      return
    }

    const recognition = new Recognition()
    recognitionRef.current = recognition
    recognition.lang = locale
    // Interim results make the text appear while the citizen speaks; continuous
    // mode keeps the microphone open between short pauses.
    recognition.interimResults = true
    recognition.continuous = true
    recognition.maxAlternatives = 3

    const sessionBase = accumulatedRef.current
    let sessionFinal = ''

    recognition.onresult = (event) => {
      let finalText = ''
      let interimText = ''
      for (let index = 0; index < event.results.length; index += 1) {
        const result = event.results[index]
        if (!result) continue
        const alternative = result[0]
        const text = alternative?.transcript?.trim() ?? ''
        if (!text) continue
        if (result.isFinal) {
          finalText = `${finalText} ${text}`.trim()
        } else {
          interimText = `${interimText} ${text}`.trim()
        }
      }
      sessionFinal = finalText
      const transcript = readTranscript(sessionBase, sessionFinal, interimText)
      if (transcript) onTextRef.current(transcript)
    }

    recognition.onstart = () => {
      setListening(true)
    }

    recognition.onerror = (event) => {
      const code = event?.error
      if (code === 'no-speech' || code === 'aborted') return
      if (code === 'language-not-supported' && !fallback) {
        // Retry with the English-India model once.
        usedFallbackRef.current = true
        stoppedRef.current = true
        clearRestartTimer()
        try {
          recognition.abort()
        } catch {
          // Ignore.
        }
        start('en-IN', true)
        toast.info('Tamil voice is not available in this browser. Using English (India).')
        return
      }
      stoppedRef.current = true
      setListening(false)
      if (!fallback && languageRef.current === 'ta' && code === 'network') {
        // A network error can come from the Tamil model; the English model
        // works offline in more browsers.
        usedFallbackRef.current = true
        start('en-IN', true)
        toast.info('Tamil voice needs a connection. Using English (India) instead.')
        return
      }
      toast.error(errorMessage(code))
    }

    recognition.onend = () => {
      // A replaced instance (language fallback) must not start another session.
      if (recognitionRef.current !== recognition) return
      recognitionRef.current = null
      accumulatedRef.current = `${sessionBase} ${sessionFinal}`.trim()
      if (stoppedRef.current) {
        setListening(false)
        return
      }
      // Chrome stops after a pause even in continuous mode. Restart while the
      // citizen is still dictating, but not forever.
      if (restartCountRef.current >= MAX_RESTARTS) {
        stop()
        toast.info('Voice input stopped. Tap the microphone again to continue.')
        return
      }
      restartCountRef.current += 1
      clearRestartTimer()
      restartTimerRef.current = window.setTimeout(() => {
        if (stoppedRef.current) return
        const locale = usedFallbackRef.current ? 'en-IN' : speechLocale(languageRef.current)
        start(locale, usedFallbackRef.current)
      }, RESTART_DELAY_MS)
    }

    try {
      recognition.start()
      stoppedRef.current = false
      setListening(true)
    } catch {
      setListening(false)
      toast.error('Voice input is already running. Tap the microphone to stop it.')
    }
  }

  const toggle = () => {
    if (listening) {
      stop()
      return
    }
    accumulatedRef.current = ''
    restartCountRef.current = 0
    usedFallbackRef.current = false
    start(speechLocale(language), false)
  }

  useEffect(() => {
    return () => {
      stoppedRef.current = true
      if (restartTimerRef.current !== null) window.clearTimeout(restartTimerRef.current)
      const recognition = recognitionRef.current
      recognitionRef.current = null
      try {
        recognition?.abort()
      } catch {
        // Already stopped.
      }
    }
  }, [])

  return { listening, toggle }
}
