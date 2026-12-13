import { useTranslation } from 'react-i18next'
import { Languages } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import { useAppStore } from '../../store/useAppStore'
import type { Language } from '../../types'

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation()
  const language = useAppStore((state) => state.language)
  const setLanguage = useAppStore((state) => state.setLanguage)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-ink-900/10 bg-white px-3 text-sm font-medium text-ink-700 transition hover:bg-paper"
          aria-label={t('common.language')}
        >
          <Languages className="h-4 w-4 text-emeraldteal-700" />
          {compact ? null : (
            <span>
              {language === 'ta' ? 'தமிழ்' : language === 'tanglish' ? 'Tanglish' : 'English'}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t('common.language')} / மொழி</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={language}
          onValueChange={(value) => setLanguage(value as Language)}
        >
          <DropdownMenuRadioItem value="en">English</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="ta">
            <span className="tamil-text">தமிழ் (Tamil)</span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="tanglish">Tanglish (Tamil in English letters)</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
