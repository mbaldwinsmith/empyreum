import { trace } from './path'

self.onmessage = ({data}) => self.postMessage(trace(data))
