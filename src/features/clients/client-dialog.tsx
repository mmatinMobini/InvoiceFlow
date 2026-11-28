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

const clientSchema = z.object({
  name: z.string().trim().min(1, 'Contact name is required'),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email'),
  company: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
  city: z.string().trim().optional(),
  country: z.string().trim().optional(),
  taxId: z.string().trim().optional(),
  notes: z.string().trim().optional(),
})

type ClientFormValues = z.infer<typeof clientSchema>

export interface ClientDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** When provided the dialog edits this client instead of creating one. */
  client?: Client | null
}

/** Full create/edit client dialog with validation. */
export function ClientDialog({ open, onOpenChange, client }: ClientDialogProps) {
  const isEdit = Boolean(client)

  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema),
    defaultValues: {
      name: '',
      email: '',
      company: '',
      phone: '',
      address: '',
      city: '',
      country: '',
      taxId: '',
      notes: '',
    },
  })

  useEffect(() => {
    if (!open) return
    if (client) {
      form.reset({
        name: client.name,
        email: client.email,
        company: client.company ?? '',
        phone: client.phone ?? '',
        address: client.address ?? '',
        city: client.city ?? '',
        country: client.country ?? '',
        taxId: client.taxId ?? '',
        notes: client.notes ?? '',
      })
    } else {
      form.reset({
        name: '',
        email: '',
        company: '',
        phone: '',
        address: '',
        city: '',
        country: '',
        taxId: '',
        notes: '',
      })
    }
  }, [open, client, form])

  const onSubmit = (values: ClientFormValues) => {
    const payload = {
      ...values,
      company: values.company || undefined,
      phone: values.phone || undefined,
      address: values.address || undefined,
      city: values.city || undefined,
      country: values.country || undefined,
      taxId: values.taxId || undefined,
      notes: values.notes || undefined,
    }

    if (client) {
      useClientStore.getState().updateClient(client.id, payload)
      toast.success(`${payload.name} updated`)
    } else {
      useClientStore.getState().addClient(payload)
      toast.success(`${payload.name} added to clients`)
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit client' : 'New client'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Update the client’s contact and billing information.'
              : 'Add a client to start billing them.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cl-name">Contact name</Label>
              <Input id="cl-name" placeholder="Jane Cooper" {...form.register('name')} />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cl-company">Company</Label>
              <Input id="cl-company" placeholder="Company Ltd." {...form.register('company')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cl-email">Email</Label>
              <Input id="cl-email" type="email" placeholder="billing@company.com" {...form.register('email')} />
              {form.formState.errors.email && (
                <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cl-phone">Phone</Label>
              <Input id="cl-phone" placeholder="+1 (555) 000-0000" {...form.register('phone')} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cl-address">Address</Label>
              <Textarea id="cl-address" placeholder="Street and number" {...form.register('address')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cl-city">City / Region</Label>
              <Input id="cl-city" placeholder="San Francisco, CA" {...form.register('city')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cl-country">Country</Label>
              <Input id="cl-country" placeholder="United States" {...form.register('country')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cl-tax">Tax ID</Label>
              <Input id="cl-tax" placeholder="EU1234567" {...form.register('taxId')} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cl-notes">Notes</Label>
              <Textarea id="cl-notes" placeholder="Payment preferences, PO requirements…" {...form.register('notes')} />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">{isEdit ? 'Save changes' : 'Add client'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
