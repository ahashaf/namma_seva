import { useRef, useState } from 'react'
import { toast } from 'sonner'

/**
 * Minimal Web Speech API wrapper used by the voice buttons in the workspace.
 * Uses the browser's own dictation engine; nothing is sent to Namma Seva.
 */

interface SpeechResultAlternative {
  transcript: string
}

interface SpeechResult {
  0: SpeechResultAlternative
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechResult>
}

interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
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

export function useVoiceDictation(language: 'en' | 'ta' | 'tanglish', onText: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const stopRef = useRef<null | (() => void)>(null)

  const toggle = () => {
    if (listening) {
      stopRef.current?.()
      stopRef.current = null
      setListening(false)
      return
    }

    const Recognition = getRecognition()
    if (!Recognition) {
      toast.info('Voice input is not supported in this browser.')
      return
    }

    const recognition = new Recognition()
    recognition.lang = language === 'ta' ? 'ta-IN' : 'en-IN'
    recognition.interimResults = false
    recognition.continuous = false
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? '')
        .join(' ')
        .trim()
      if (transcript) onText(transcript)
    }
    recognition.onerror = () => {
      setListening(false)
      toast.error('Could not capture that. Please try again or type instead.')
    }
    recognition.onend = () => setListening(false)

    recognition.start()
    stopRef.current = () => recognition.stop()
    setListening(true)
  }

  return { listening, toggle }
}
