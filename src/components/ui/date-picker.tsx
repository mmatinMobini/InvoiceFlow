import { format } from 'date-fns'
import { CalendarIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn, parseDate } from '@/lib/utils'

export interface DatePickerProps {
  value?: string
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  disabledBefore?: string
  id?: string
  className?: string
}

/**
 * Popover-based date picker operating on ISO yyyy-MM-dd strings.
 */
export function DatePicker({
  value,
  onChange,
  placeholder = 'Pick a date',
  disabled,
  disabledBefore,
  id,
  className,
}: DatePickerProps) {
  const selected = parseDate(value) ?? undefined
  const disabledBeforeDate = parseDate(disabledBefore) ?? undefined

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            'h-9 w-full justify-start px-3 text-left font-normal shadow-soft',
            !value && 'text-muted-foreground',
            className,
          )}
        >
          <CalendarIcon className="mr-1 h-4 w-4 text-muted-foreground" />
          {selected ? format(selected, 'MMM d, yyyy') : <span>{placeholder}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          onSelect={(date) => {
            onChange(date ? format(date, 'yyyy-MM-dd') : '')
          }}
          disabled={disabledBeforeDate ? [{ before: disabledBeforeDate }] : undefined}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  )
}
