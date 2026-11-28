import { useEffect, useRef, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  Building2,
  Download,
  Monitor,
  Moon,
  Palette,
  ReceiptText,
  RefreshCcw,
  RotateCcw,
  Save,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { PageHeader } from '@/components/shared/page-header'
import { PageTransition } from '@/components/shared/page-transition'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { ErrorBoundary } from '@/components/error-boundary'
import { useTheme } from '@/app/providers/theme-provider'
import { useSettingsStore } from '@/store/settingsStore'
import { clearAllData, resetDemoData } from '@/store/bootstrap'
import { storageService } from '@/services/storage/storageService'
import { CURRENCIES, PAYMENT_TERMS, PAYMENT_TERMS_META } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { CurrencyCode, PaymentTerms, Settings, ThemePreference } from '@/types'

/* ---------------------------- schema ------------------------------ */

const settingsSchema = z
  .object({
    name: z.string().trim().min(1, 'Business name is required').max(80),
    email: z.string().trim().email('Enter a valid email').or(z.literal('')),
    phone: z.string().trim().max(40),
    address: z.string().trim().max(400),
    defaultCurrency: z.enum(CURRENCIES as [CurrencyCode, ...CurrencyCode[]]),
    defaultTaxRate: z.coerce
      .number({ invalid_type_error: 'Enter a tax rate' })
      .min(0, 'Cannot be negative')
      .max(100, 'Percentage tax cannot exceed 100%'),
    defaultPaymentTerms: z.enum(PAYMENT_TERMS as [PaymentTerms, ...PaymentTerms[]]),
    invoiceNumberPrefix: z.string().trim().max(12, 'Prefix is too long'),
    defaultNotes: z.string().trim().max(1000),
    defaultTerms: z.string().trim().max(1000),
  })

type SettingsFormValues = z.infer<typeof settingsSchema>

const MAX_LOGO_BYTES = 400 * 1024 // keep well below localStorage quota

function SettingsForm() {
  const settings = useSettingsStore((s) => s.settings)
  const updateSettings = useSettingsStore((s) => s.updateSettings)
  const updateBusiness = useSettingsStore((s) => s.updateBusiness)
  const theme = useTheme()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [logoTooLarge, setLogoTooLarge] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: toFormValues(settings),
    mode: 'onTouched',
  })

  // Re-sync the form if settings change elsewhere (e.g. reset demo data).
  useEffect(() => {
    form.reset(toFormValues(settings))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.business.name, settings.invoiceNumberPrefix, settings.defaultCurrency])

  const onSubmit = (values: SettingsFormValues) => {
    updateSettings({
      defaultCurrency: values.defaultCurrency,
      defaultTaxRate: values.defaultTaxRate,
      defaultTaxType: 'percentage',
      defaultPaymentTerms: values.defaultPaymentTerms,
      invoiceNumberPrefix: values.invoiceNumberPrefix,
      defaultNotes: values.defaultNotes,
      defaultTerms: values.defaultTerms,
    })
    updateBusiness({
      name: values.name,
      email: values.email,
      phone: values.phone,
      address: values.address,
    })
    toast.success('Settings saved', {
      description: 'New invoices will use these defaults.',
    })
  }

  const handleLogoChange = (file: File | undefined) => {
    if (!file) return
    setLogoTooLarge(false)
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file')
      return
    }
    if (file.size > MAX_LOGO_BYTES) {
      setLogoTooLarge(true)
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateBusiness({ logo: reader.result })
        toast.success('Logo updated')
      }
    }
    reader.readAsDataURL(file)
  }

  const dirty = form.formState.isDirty

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6" noValidate>
      {/* ------------------------- business ------------------------- */}
      <Card>
        <CardHeader className="flex-row items-start gap-3 space-y-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Building2 className="h-4 w-4" />
          </span>
          <div>
            <CardTitle>Business profile</CardTitle>
            <CardDescription>Shown on every invoice and PDF you generate.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted">
                {settings.business.logo ? (
                  <img src={settings.business.logo} alt="Business logo" className="h-full w-full object-contain" />
                ) : (
                  <Building2 className="h-6 w-6 text-muted-foreground" />
                )}
              </div>
              <div className="space-y-1.5">
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                    <Upload className="h-3.5 w-3.5" />
                    Upload
                  </Button>
                  {settings.business.logo && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => {
                        updateBusiness({ logo: undefined })
                        toast.success('Logo removed')
                      }}
                    >
                      Remove
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  PNG or JPG, up to 400 KB
                </p>
                {logoTooLarge && (
                  <p className="text-xs text-destructive">That image is too large. Choose one under 400 KB.</p>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    handleLogoChange(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </div>
            </div>
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="set-name">Business name</Label>
              <Input id="set-name" {...form.register('name')} aria-invalid={!!form.formState.errors.name} />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="set-email">Email</Label>
              <Input id="set-email" type="email" placeholder="billing@company.com" {...form.register('email')} />
              {form.formState.errors.email && (
                <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-phone">Phone</Label>
              <Input id="set-phone" placeholder="+1 (555) 000-0000" {...form.register('phone')} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="set-address">Business address</Label>
              <Textarea id="set-address" rows={3} placeholder="Street, City, Country" {...form.register('address')} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ------------------------ invoicing ------------------------- */}
      <Card>
        <CardHeader className="flex-row items-start gap-3 space-y-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ReceiptText className="h-4 w-4" />
          </span>
          <div>
            <CardTitle>Invoicing defaults</CardTitle>
            <CardDescription>Pre-filled for every new invoice.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="set-currency">Default currency</Label>
              <Controller
                control={form.control}
                name="defaultCurrency"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="set-currency">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CURRENCIES.map((code) => (
                        <SelectItem key={code} value={code}>
                          {code}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-tax">Default tax rate (%)</Label>
              <Input
                id="set-tax"
                type="number"
                min={0}
                max={100}
                step="0.1"
                inputMode="decimal"
                aria-invalid={!!form.formState.errors.defaultTaxRate}
                {...form.register('defaultTaxRate')}
              />
              {form.formState.errors.defaultTaxRate && (
                <p className="text-xs text-destructive">{form.formState.errors.defaultTaxRate.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-terms">Default payment terms</Label>
              <Controller
                control={form.control}
                name="defaultPaymentTerms"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="set-terms">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_TERMS.map((terms) => (
                        <SelectItem key={terms} value={terms}>
                          {PAYMENT_TERMS_META[terms].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-prefix">Invoice number prefix</Label>
              <Input id="set-prefix" placeholder="INV-" {...form.register('invoiceNumberPrefix')} />
              <p className="text-xs text-muted-foreground">
                Next invoice:{' '}
                <span className="font-medium text-foreground tabular-nums">
                  {settings.invoiceNumberPrefix}
                  {settings.nextInvoiceNumber}
                </span>
              </p>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="set-notes">Default invoice notes</Label>
              <Textarea id="set-notes" rows={3} {...form.register('defaultNotes')} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="set-default-terms">Default terms &amp; conditions</Label>
              <Textarea id="set-default-terms" rows={3} {...form.register('defaultTerms')} />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={!dirty}>
              <Save className="h-4 w-4" />
              Save changes
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* --------------------------- theme -------------------------- */}
      <Card>
        <CardHeader className="flex-row items-start gap-3 space-y-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Palette className="h-4 w-4" />
          </span>
          <div>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>Choose how InvoiceFlow looks. Saved instantly.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Theme">
            {(
              [
                { value: 'light', label: 'Light', icon: Sun, hint: 'Bright, neutral surfaces' },
                { value: 'dark', label: 'Dark', icon: Moon, hint: 'Low-light friendly' },
                { value: 'system', label: 'System', icon: Monitor, hint: 'Match your OS setting' },
              ] as const
            ).map((option) => {
              const active = theme.theme === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => theme.setTheme(option.value as ThemePreference)}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border p-4 text-left transition-all hover:shadow-soft',
                    active ? 'border-primary ring-2 ring-primary/20' : 'border-border',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                      active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                    )}
                  >
                    <option.icon className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">{option.label}</span>
                    <span className="block text-xs text-muted-foreground">{option.hint}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* ---------------------------- data -------------------------- */}
      <Card className="border-destructive/30">
        <CardHeader className="flex-row items-start gap-3 space-y-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <RotateCcw className="h-4 w-4" />
          </span>
          <div>
            <CardTitle>Data &amp; demo</CardTitle>
            <CardDescription>
              All data lives in this browser's local storage. Export a backup before resetting.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <DataAction
              icon={Download}
              title="Export data"
              description="Download a JSON backup"
              onClick={() => {
                const json = storageService.exportAll()
                const blob = new Blob([json], { type: 'application/json' })
                const url = URL.createObjectURL(blob)
                const link = document.createElement('a')
                link.href = url
                link.download = `invoiceflow-backup-${new Date().toISOString().slice(0, 10)}.json`
                link.click()
                URL.revokeObjectURL(url)
                toast.success('Backup exported')
              }}
            />
            <DataAction
              icon={Upload}
              title="Import data"
              description="Restore a JSON backup"
              onClick={() => {
                const input = document.createElement('input')
                input.type = 'file'
                input.accept = 'application/json'
                input.onchange = () => {
                  const file = input.files?.[0]
                  if (!file) return
                  const reader = new FileReader()
                  reader.onload = () => {
                    const ok = storageService.importAll(typeof reader.result === 'string' ? reader.result : '')
                    if (!ok) {
                      toast.error('Import failed', { description: 'That file is not a valid InvoiceFlow backup.' })
                      return
                    }
                    toast.success('Backup imported', { description: 'Reloading to apply…' })
                    window.setTimeout(() => window.location.reload(), 900)
                  }
                  reader.readAsText(file)
                }
                input.click()
              }}
            />
            <DataAction
              icon={RefreshCcw}
              title="Reset demo data"
              description="Restore the sample dataset"
              onClick={() => setResetOpen(true)}
            />
          </div>
          <Separator />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Danger zone — permanently deletes every invoice, client, payment and setting.
            </p>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setClearOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear all data
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Sticky save bar */}
      <div
        className={cn(
          'sticky bottom-4 z-20 flex justify-end transition-all',
          dirty ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0',
        )}
      >
        <div className="flex items-center gap-3 rounded-xl border bg-popover/95 px-4 py-3 shadow-pop glass">
          <span className="text-sm text-muted-foreground">You have unsaved changes</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              form.reset(toFormValues(settings))
            }}
          >
            Discard
          </Button>
          <Button type="submit" size="sm">
            <Save className="h-3.5 w-3.5" />
            Save
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset demo data?"
        description="This replaces your current data with the original sample dataset. Export a backup first if you want to keep your changes."
        confirmLabel="Reset demo data"
        onConfirm={() => {
          resetDemoData()
          toast.success('Demo data restored', { description: 'Reloading…' })
          window.setTimeout(() => window.location.reload(), 900)
        }}
      />
      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="Clear all data?"
        description="Every invoice, client, payment and setting will be permanently deleted from this browser. This cannot be undone."
        confirmLabel="Delete everything"
        onConfirm={() => {
          clearAllData()
          toast.success('All data cleared', { description: 'Reloading…' })
          window.setTimeout(() => window.location.reload(), 900)
        }}
      />
    </form>
  )
}

/* ---------------------------- helpers ----------------------------- */

function toFormValues(settings: Settings): SettingsFormValues {
  return {
    name: settings.business.name,
    email: settings.business.email,
    phone: settings.business.phone,
    address: settings.business.address,
    defaultCurrency: settings.defaultCurrency,
    defaultTaxRate: settings.defaultTaxRate,
    defaultPaymentTerms: settings.defaultPaymentTerms,
    invoiceNumberPrefix: settings.invoiceNumberPrefix,
    defaultNotes: settings.defaultNotes,
    defaultTerms: settings.defaultTerms,
  }
}

function DataAction({
  icon: Icon,
  title,
  description,
  onClick,
}: {
  icon: typeof Download
  title: string
  description: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-start gap-3 rounded-xl border p-4 text-left transition-all hover:border-primary/40 hover:shadow-soft active:scale-[0.99]"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-4 w-4" />
      </span>
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs text-muted-foreground">{description}</span>
      </span>
    </button>
  )
}

/* ---------------------------- page ------------------------------- */

export default function SettingsPage() {
  return (
    <PageTransition>
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader
          title="Settings"
          description="Configure your business profile, invoicing defaults and appearance."
        />
        <ErrorBoundary>
          <SettingsForm />
        </ErrorBoundary>
      </div>
    </PageTransition>
  )
}
