import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Plus, Trash2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../../../shared/components/ui/dialog'
import { Button } from '../../../shared/components/ui/button'
import { Checkbox } from '../../../shared/components/ui/checkbox'
import { Label } from '../../../shared/components/ui/label'
import { cn } from '../../../shared/lib/utils'
import { queryClient } from '../../../app/queryClient'
import { fetchWithChaos } from '../../../shared/lib/fetchWithChaos'
import type { EventType, WebhookEndpoint } from '../../../mocks/types'
import {
  endpointFormSchema,
  SELECTABLE_EVENT_TYPES,
  toRetryStrategyPayload,
  type EndpointFormValues,
} from '../endpointSchema'

interface EndpointFormModalProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
}

export const EndpointFormModal = ({ open, onOpenChange }: EndpointFormModalProps) => {
  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<EndpointFormValues>({
    resolver: zodResolver(endpointFormSchema),
    defaultValues: {
      url: 'https://',
      description: '',
      customHeaders: [{ key: 'x-webhook-secret', value: '' }],
      eventTypes: ['payment.succeeded', 'invoice.payment_failed'],
      retryType: 'exponential',
      maxRetries: 5,
      delayMs: 5000,
      initialDelayMs: 1000,
      backoffMultiplier: 2,
    },
  })

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'customHeaders',
  })

  const retryType = watch('retryType')
  const selectedEvents = watch('eventTypes')

  const createEndpointMutation = useMutation({
    mutationFn: async (values: EndpointFormValues) => {
      const payload = {
        url: values.url,
        description: values.description ?? '',
        eventTypes: values.eventTypes as EventType[],
        retryStrategy: toRetryStrategyPayload(values),
        customHeaders: values.customHeaders,
      }
      const res = await fetchWithChaos('/api/endpoints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`)
      }
      return res.json() as Promise<WebhookEndpoint>
    },
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['endpoints'] })
      toast.success('Webhook endpoint created', {
        description: created.url,
      })
      reset()
      onOpenChange(false)
    },
    onError: (err) => {
      toast.error('Failed to create endpoint', {
        description: err instanceof Error ? err.message : 'Unknown error',
      })
    },
  })

  const toggleEventType = (eventType: EventType) => {
    const exists = selectedEvents.includes(eventType)
    const next = exists
      ? selectedEvents.filter((t) => t !== eventType)
      : [...selectedEvents, eventType]
    setValue('eventTypes', next, { shouldValidate: true })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0">
        <DialogHeader>
          <DialogTitle>New Webhook Endpoint</DialogTitle>
          <DialogDescription>
            Configure a destination URL, custom headers, subscribed events, and retry policy.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => void handleSubmit((vals) => createEndpointMutation.mutate(vals))(e)}
          className="scroll-container flex-1 overflow-y-auto px-6 py-4 space-y-5"
        >
          {/* Destination URL */}
          <div className="space-y-1.5">
            <Label htmlFor="endpoint-url">Destination URL (HTTPS)</Label>
            <input
              id="endpoint-url"
              type="url"
              placeholder="https://api.yourapp.com/webhooks"
              {...register('url')}
              className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
            {errors.url && (
              <p className="text-[11px] text-red-400">{errors.url.message}</p>
            )}
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label htmlFor="endpoint-desc">Description (optional)</Label>
            <input
              id="endpoint-desc"
              type="text"
              placeholder="Production billing event receiver"
              {...register('description')}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
            {errors.description && (
              <p className="text-[11px] text-red-400">{errors.description.message}</p>
            )}
          </div>

          {/* Custom Headers (useFieldArray) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Custom Headers</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1 px-2 text-xs"
                onClick={() => append({ key: '', value: '' })}
              >
                <Plus className="h-3 w-3" />
                Add Header
              </Button>
            </div>
            <div className="space-y-2">
              {fields.map((field, index) => (
                <div key={field.id} className="flex items-start gap-2">
                  <div className="flex-1 space-y-1">
                    <input
                      placeholder="Header key (e.g. x-api-key)"
                      {...register(`customHeaders.${index}.key`)}
                      className="h-8 w-full rounded-md border border-input bg-background px-2.5 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    {errors.customHeaders?.[index]?.key && (
                      <p className="text-[10px] text-red-400">
                        {errors.customHeaders[index]?.key?.message}
                      </p>
                    )}
                  </div>
                  <div className="flex-1 space-y-1">
                    <input
                      placeholder="Header value"
                      {...register(`customHeaders.${index}.value`)}
                      className="h-8 w-full rounded-md border border-input bg-background px-2.5 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    {errors.customHeaders?.[index]?.value && (
                      <p className="text-[10px] text-red-400">
                        {errors.customHeaders[index]?.value?.message}
                      </p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0 text-muted-foreground hover:text-red-400"
                    onClick={() => remove(index)}
                    aria-label="Remove header"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
              {fields.length === 0 && (
                <p className="text-xs text-muted-foreground font-mono">
                  No custom headers configured.
                </p>
              )}
            </div>
          </div>

          {/* Subscribed Event Types */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Subscribed Event Types ({selectedEvents.length} selected)</Label>
              <button
                type="button"
                onClick={() =>
                  setValue(
                    'eventTypes',
                    selectedEvents.length === SELECTABLE_EVENT_TYPES.length
                      ? []
                      : [...SELECTABLE_EVENT_TYPES],
                    { shouldValidate: true },
                  )
                }
                className="font-mono text-[11px] text-primary hover:underline"
              >
                {selectedEvents.length === SELECTABLE_EVENT_TYPES.length
                  ? 'Deselect all'
                  : 'Select all'}
              </button>
            </div>
            <div className="scroll-container grid max-h-40 grid-cols-2 gap-2 overflow-y-auto rounded-lg border border-border bg-background/60 p-3">
              {SELECTABLE_EVENT_TYPES.map((evType) => {
                const checked = selectedEvents.includes(evType)
                return (
                  <label
                    key={evType}
                    className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 hover:bg-accent/50"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => toggleEventType(evType)}
                    />
                    <span className="truncate font-mono text-[11px] text-foreground">
                      {evType}
                    </span>
                  </label>
                )
              })}
            </div>
            {errors.eventTypes && (
              <p className="text-[11px] text-red-400">{errors.eventTypes.message}</p>
            )}
          </div>

          {/* Retry Strategy */}
          <div className="space-y-3 rounded-lg border border-border bg-background/60 p-3.5">
            <div className="flex items-center justify-between">
              <Label>Retry Strategy</Label>
              <div className="flex rounded-md border border-input bg-background p-0.5">
                {(['fixed', 'exponential'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setValue('retryType', mode, { shouldValidate: true })}
                    className={cn(
                      'rounded px-2.5 py-1 font-mono text-xs capitalize transition-colors',
                      retryType === mode
                        ? 'bg-primary/20 text-primary'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {mode === 'fixed' ? 'Fixed Delay' : 'Exponential Backoff'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="maxRetries">Max Retries (1–10)</Label>
                <input
                  id="maxRetries"
                  type="number"
                  min={1}
                  max={10}
                  {...register('maxRetries', { valueAsNumber: true })}
                  className="h-8 w-full rounded-md border border-input bg-background px-2.5 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                />
                {errors.maxRetries && (
                  <p className="text-[10px] text-red-400">{errors.maxRetries.message}</p>
                )}
              </div>

              {retryType === 'fixed' ? (
                <div className="space-y-1">
                  <Label htmlFor="delayMs">Delay (ms)</Label>
                  <input
                    id="delayMs"
                    type="number"
                    min={100}
                    step={100}
                    {...register('delayMs', { valueAsNumber: true })}
                    className="h-8 w-full rounded-md border border-input bg-background px-2.5 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                  {errors.delayMs && (
                    <p className="text-[10px] text-red-400">{errors.delayMs.message}</p>
                  )}
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <Label htmlFor="initialDelayMs">Initial Delay (ms)</Label>
                    <input
                      id="initialDelayMs"
                      type="number"
                      min={100}
                      step={100}
                      {...register('initialDelayMs', { valueAsNumber: true })}
                      className="h-8 w-full rounded-md border border-input bg-background px-2.5 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    {errors.initialDelayMs && (
                      <p className="text-[10px] text-red-400">
                        {errors.initialDelayMs.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="backoffMultiplier">Multiplier</Label>
                    <input
                      id="backoffMultiplier"
                      type="number"
                      min={1.1}
                      max={10}
                      step={0.1}
                      {...register('backoffMultiplier', { valueAsNumber: true })}
                      className="h-8 w-full rounded-md border border-input bg-background px-2.5 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    {errors.backoffMultiplier && (
                      <p className="text-[10px] text-red-400">
                        {errors.backoffMultiplier.message}
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={createEndpointMutation.isPending}
              className="gap-1.5"
            >
              {createEndpointMutation.isPending && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              Create Endpoint
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
