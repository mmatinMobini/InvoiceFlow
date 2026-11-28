import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useClientStore } from '@/store/clientStore'
import type { Client } from '@/types'

const quickClientSchema = z.object({
  name: z.string().trim().min(1, 'Contact name is required'),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email'),
  company: z.string().trim().optional(),
  address: z.string().trim().optional(),
  taxId: z.string().trim().optional(),
})

type QuickClientValues = z.infer<typeof quickClientSchema>

export interface ClientQuickDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called with the newly created client. */
  onCreated?: (client: Client) => void
}

/** Minimal client creation form, usable inline (e.g. from the invoice form). */
export function ClientQuickDialog({ open, onOpenChange, onCreated }: ClientQuickDialogProps) {
  const form = useForm<QuickClientValues>({
    resolver: zodResolver(quickClientSchema),
    defaultValues: { name: '', email: '', company: '', address: '', taxId: '' },
  })

  useEffect(() => {
    if (open) form.reset({ name: '', email: '', company: '', address: '', taxId: '' })
  }, [open, form])

  const onSubmit = (values: QuickClientValues) => {
    const client = useClientStore.getState().addClient({
      name: values.name,
      email: values.email,
      company: values.company || undefined,
      address: values.address || undefined,
      taxId: values.taxId || undefined,
    })
    toast.success(`${client.name} added to clients`)
    onOpenChange(false)
    onCreated?.(client)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New client</DialogTitle>
          <DialogDescription>
            Create a client without leaving the invoice. You can add more details later.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="qc-name">Contact name</Label>
            <Input id="qc-name" placeholder="Jane Cooper" {...form.register('name')} />
            {form.formState.errors.name && (
              <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="qc-email">Email</Label>
            <Input id="qc-email" type="email" placeholder="jane@company.com" {...form.register('email')} />
            {form.formState.errors.email && (
              <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="qc-company">Company (optional)</Label>
            <Input id="qc-company" placeholder="Company Ltd." {...form.register('company')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="qc-address">Address (optional)</Label>
            <Textarea id="qc-address" placeholder="Street, City, Country" {...form.register('address')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="qc-tax">Tax ID (optional)</Label>
            <Input id="qc-tax" placeholder="EU1234567" {...form.register('taxId')} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Create client</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
