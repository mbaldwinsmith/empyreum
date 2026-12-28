/// <reference types="vite/client" />
import domain from '../CNAME?raw'

// Standalone downloads also need an absolute, public destination.
export const readerURL = `https://${domain.trim()}/`
