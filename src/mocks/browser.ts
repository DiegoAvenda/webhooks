import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'

export const worker = setupWorker(...handlers)

export const startMsw = async (): Promise<void> => {
  await worker.start({
    serviceWorker: {
      url: '/mockServiceWorker.js',
    },
  })
}
